(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const truth=v=>v===true||v===1||key(v)==='true';
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const list=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const number=v=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
    const money=v=>{const n=number(v);return n===null?'N/A':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
    const today=()=>{const d=new Date();return `${String(d.getDate()).padStart(2,'0')}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][d.getMonth()]}-${d.getFullYear()}`;};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const zero='00000000-0000-0000-0000-000000000000';
    const app=Vue.createApp({
        data(){return{academicYearId:'',termId:'',classId:'',years:[],terms:[],classes:[],filtersLoading:false,filtersError:'',isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/itemizedFees.html',reportTitle:'Itemized Fees Report',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);},
            termOptions(){return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id&&x.name);},
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));}
        },
        watch:{academicYearId(){this.clearReport();},termId(){this.clearReport();},classId(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){
                if(this.filtersLoading)return;this.filtersLoading=true;this.filtersError='';
                try{const [years,terms,classes]=await Promise.all([this.get('/SchoolManager/GetAcademicYears'),this.get('/jsonDataSample/terms.json?v='+Date.now()),this.get('/SchoolManager/GetLevelClasses')]);
                    const e=errorInfo(years)||errorInfo(terms)||errorInfo(classes);if(e)throw Error(e);this.years=list(years);this.terms=list(terms);this.classes=list(classes);
                }catch(e){console.error('Itemized fees filters failed:',e);this.filtersError='Unable to load report filters.';this.toastHandler('error',this.filtersError);}
                finally{this.filtersLoading=false;}
            },
            async getReportData(){
                if(this.isLoading)return;
                if([this.academicYearId,this.termId,this.classId].some(v=>!text(v)||key(v)===zero)){this.toastHandler('warning','Select an academic year, term and class.');return;}
                const sel={academicYearId:this.academicYearId,termId:this.termId,classId:this.classId};
                this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                try{
                    const [raw,header,profile]=await Promise.all([this.get('/SchoolManager/GetFeeSetupItems',{params:sel}),this.get('/SchoolManager/GetReportHeader',{params:{title:'Itemized Fees Report'}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(seq!==this.requestSeq||sel.academicYearId!==this.academicYearId||sel.termId!==this.termId||sel.classId!==this.classId)return;
                    const e=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(e){this.toastHandler('warning',e);return;}
                    const data=list(raw);if(!data.length){this.toastHandler('warning','No fee setup items found for the selected criteria.');return;}
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignature','ShowSignature'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const amounts=data.map(r=>number(pick(r,'amount','Amount')));
                    const total=amounts.some(n=>n===null)?'N/A':money(amounts.reduce((sum,n)=>sum+n,0));
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||'Itemized Fees Report',currencyName:pick(h,'currencyName','CurrencyName')||'Not specified',CurrentDate:today(),rowCount:data.length,totalAmount:total,
                        academicYearName:this.yearOptions.find(x=>same(x.id,sel.academicYearId))?.name||'',termName:this.termOptions.find(x=>same(x.id,sel.termId))?.name||'',className:this.classOptions.find(x=>same(x.id,sel.classId))?.name||''};
                    const rows=data.map((r,i)=>({rowNumber:i+1,itemName:esc(pick(r,'itemName','ItemName')||pick(r,'feeItemId','FeeItemId')||'Unnamed item'),feeType:esc(pick(r,'feeType','FeeType')),amount:money(pick(r,'amount','Amount'))}));
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows};this.showReport=true;
                }catch(e){if(seq===this.requestSeq){console.error('Itemized fees report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the report.');}}
                finally{this.isLoading=false;}
            }
        },
        async mounted(){await this.loadFilters();}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
