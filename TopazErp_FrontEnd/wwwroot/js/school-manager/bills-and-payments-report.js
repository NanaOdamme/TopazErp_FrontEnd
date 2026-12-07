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
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'The endpoint returned an error.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const number=v=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
    const money=v=>{const n=number(v);return n===null?'N/A':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
    const total=(rows,keys)=>{const values=rows.map(r=>number(pick(r,...keys)));return values.some(v=>v===null)?'N/A':money(values.reduce((sum,n)=>sum+n,0));};
    const percent=v=>{const n=number(v);return n===null?'N/A':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
    const displayDate=v=>{const s=text(v);const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s);if(!m)return s;return `${m[3]}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m[2])-1]||m[2]}-${m[1]}`;};
    const today=()=>{const d=new Date();return displayDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const types=[{id:'students',name:'Bills and Payments',path:'/ReportTemplates/school/billsAndPayments.html',endpoint:'/SchoolManager/GetBillsAndPayments'},
        {id:'items',name:'Bill Items Payments',path:'/ReportTemplates/school/billItemsPayments.html',endpoint:'/SchoolManager/GetBillItemsPayments'}];
    const fields={beginningBalance:['beginningBalance','BeginningBalance'],totalBillAmount:['totalBillAmount','TotalBillAmount'],totalPaymentAmount:['totalPaymentAmount','TotalPaymentAmount'],balance:['balance','Balance'],calculatedBalanceDue:['calculatedBalanceDue','CalculatedBalanceDue'],totalAmount:['totalAmount','TotalAmount'],amountPaid:['amountPaid','AmountPaid']};
    const emptyGuid='00000000-0000-0000-0000-000000000000';
    const app=Vue.createApp({
        data(){return{reportType:'students',reportTypes:types,classId:'',academicYearId:'',termId:'',startDate:'',endDate:'',classes:[],years:[],terms:[],isLoading:false,showReport:false,reportData:{},reportPath:'',reportTitle:'Bills and Payments',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);},
            termOptions(){return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id&&x.name);}
        },
        watch:{reportType(){this.clearReport();},classId(){this.clearReport();},academicYearId(){this.clearReport();},termId(){this.clearReport();},startDate(){this.clearReport();},endDate(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){
                try{const [classes,years,terms]=await Promise.all([this.get('/SchoolManager/GetLevelClasses'),this.get('/SchoolManager/GetAcademicYears'),this.get('/jsonDataSample/terms.json?v='+Date.now())]);
                    const error=errorInfo(classes)||errorInfo(years)||errorInfo(terms);if(error)throw Error(error);
                    this.classes=list(classes);this.years=list(years);this.terms=list(terms);
                }catch(e){console.error('Bills and payments filters failed:',e);this.toastHandler('error','Unable to load report filters.');}
            },
            async getReportData(){
                if(this.isLoading)return;
                const type=types.find(x=>x.id===this.reportType);if(!type){this.toastHandler('warning','Select a report type.');return;}
                if(!this.classId||key(this.classId)===emptyGuid){this.toastHandler('warning','Select a class.');return;}
                if(type.id==='items'&&(!this.academicYearId||!this.termId||key(this.academicYearId)===emptyGuid||key(this.termId)===emptyGuid)){this.toastHandler('warning','Select academic year and term.');return;}
                if(!this.startDate||!this.endDate){this.toastHandler('warning','Select start and end dates.');return;}
                if(this.startDate>this.endDate){this.toastHandler('warning','Start Date cannot be after End Date.');return;}
                const sel={type:type.id,classId:this.classId,academicYearId:this.academicYearId,termId:this.termId,startDate:this.startDate,endDate:this.endDate};
                const params={classId:sel.classId,startDate:sel.startDate,endDate:sel.endDate};
                if(type.id==='items'){params.academicYearId=sel.academicYearId;params.termId=sel.termId;}
                this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                try{
                    const [raw,header,profile]=await Promise.all([this.get(type.endpoint,{params}),this.get('/SchoolManager/GetReportHeader',{params:{title:type.name}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(seq!==this.requestSeq||sel.type!==this.reportType||sel.classId!==this.classId||sel.academicYearId!==this.academicYearId||sel.termId!==this.termId||sel.startDate!==this.startDate||sel.endDate!==this.endDate)return;
                    const e=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(e){this.toastHandler('warning',e);return;}
                    const data=list(raw);if(!data.length){this.toastHandler('warning','No records found for the selected criteria.');return;}
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignature','ShowSignature'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||type.name,currencyName:pick(h,'currencyName','CurrencyName'),CurrentDate:today(),rowCount:data.length,
                        className:this.classOptions.find(x=>same(x.id,sel.classId))?.name||'',academicYearName:this.yearOptions.find(x=>same(x.id,sel.academicYearId))?.name||'',termName:this.termOptions.find(x=>same(x.id,sel.termId))?.name||'',startDate:displayDate(sel.startDate),endDate:displayDate(sel.endDate)};
                    const rows=data.map((r,i)=>{
                        if(type.id==='students')return{rowNumber:i+1,regNo:esc(pick(r,'regNo','RegNo')),studentName:esc(pick(r,'studentName','StudentName')),
                            beginningBalance:money(pick(r,...fields.beginningBalance)),totalBillAmount:money(pick(r,...fields.totalBillAmount)),totalPaymentAmount:money(pick(r,...fields.totalPaymentAmount)),
                            balance:money(pick(r,...fields.balance)),calculatedBalanceDue:money(pick(r,...fields.calculatedBalanceDue))};
                        return{rowNumber:i+1,feeItemName:esc(pick(r,'feeItemName','FeeItemName')),totalAmount:money(pick(r,...fields.totalAmount)),percentage:percent(pick(r,'percentage','Percentage')),amountPaid:money(pick(r,...fields.amountPaid)),balance:money(pick(r,...fields.balance))};
                    });
                    const totals=type.id==='students'?{totalBeginningBalance:total(data,fields.beginningBalance),totalBills:total(data,fields.totalBillAmount),totalPayments:total(data,fields.totalPaymentAmount),totalBalance:total(data,fields.balance),totalCalculatedBalanceDue:total(data,fields.calculatedBalanceDue)}:
                        {totalBilled:total(data,fields.totalAmount),totalPaid:total(data,fields.amountPaid),totalBalance:total(data,fields.balance)};
                    this.reportData={...Object.fromEntries(Object.entries({...base,...totals}).map(([k,v])=>[k,esc(v)])),rows};
                    this.reportPath=type.path;this.reportTitle=type.name;this.showReport=true;
                }catch(e){if(seq===this.requestSeq){console.error('Bills and payments report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the report.');}}
                finally{this.isLoading=false;}
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
