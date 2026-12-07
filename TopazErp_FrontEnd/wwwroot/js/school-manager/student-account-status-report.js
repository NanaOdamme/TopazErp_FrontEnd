(() => {
    'use strict';
    const today=()=>{const d=new Date();return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);};
    const validDate=v=>{if(!/^\d{4}-\d{2}-\d{2}$/.test(v||''))return false;const d=new Date(`${v}T00:00:00Z`);return !Number.isNaN(d.getTime())&&d.toISOString().slice(0,10)===v;};
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const list=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const number=v=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
    const money=v=>{const n=number(v);if(n===null)return 'N/A';const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return n<0?`(${s})`:s;};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const truth=v=>v===true||v===1||key(v)==='true';
    const emptyGuid='00000000-0000-0000-0000-000000000000';
    const app=Vue.createApp({
        data(){return{reportType:'account',classId:'',asAtDate:today(),classes:[],filtersLoading:false,filtersError:'',isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/studentAccountStatus.html',reportTitle:'Student Account Status',viewerColor:'#0645e7',requestSeq:0};},
        computed:{classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));}},
        watch:{reportType(){this.clearReport();},classId(){this.clearReport();},asAtDate(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadClasses(){this.filtersLoading=true;this.filtersError='';try{const raw=await this.get('/SchoolManager/GetLevelClasses');const e=errorInfo(raw);if(e)throw Error(e);const result=unwrap(raw);if(!Array.isArray(result))throw Error('Unexpected class response.');this.classes=result;}catch(e){this.classes=[];this.filtersError='Unable to load classes.';this.toastHandler('error',this.filtersError);}finally{this.filtersLoading=false;}},
            async getReportData(){
                if(this.isLoading)return;
                if(this.filtersLoading||this.filtersError){this.toastHandler('warning','Load the class filter first.');return;}
                const cls=this.classOptions.find(x=>key(x.id)===key(this.classId));
                if(!cls||key(cls.id)===emptyGuid){this.toastHandler('warning','Select a class.');return;}
                if(!validDate(this.asAtDate)){this.toastHandler('warning','Select a valid as-at date.');return;}
                if(!['account','debtors'].includes(this.reportType)){this.toastHandler('warning','Select a report type.');return;}
                const sel={classId:cls.id,asAtDate:this.asAtDate,type:this.reportType};const title=sel.type==='debtors'?'Student Debtors':'Student Account Status';
                this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                const current=()=>seq===this.requestSeq&&key(this.classId)===key(sel.classId)&&this.asAtDate===sel.asAtDate&&this.reportType===sel.type;
                try{
                    const [raw,header,profile]=await Promise.all([this.get('/SchoolManager/GetStudentAccountStatus',{params:{classId:sel.classId,asAtDate:sel.asAtDate}}),this.get('/SchoolManager/GetReportHeader',{params:{title}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(!current())return;const error=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(error){this.toastHandler('warning',error);return;}
                    const data=unwrap(raw);if(!Array.isArray(data))throw Error('Unexpected student account status response.');
                    if(!data.length){this.toastHandler('warning','No account status records found for the selected class and date.');return;}
                    for(const r of data){if(!r||typeof r!=='object'||Array.isArray(r))throw Error('Invalid student account status record.');const returned=text(pick(r,'classId','ClassId'));if(returned&&key(returned)!==key(sel.classId))throw Error('The response includes a record for a different class.');}
                    const missing=data.filter(r=>number(pick(r,'balanceDue','BalanceDue'))===null).length;
                    const selected=sel.type==='debtors'?data.filter(r=>{const n=number(pick(r,'balanceDue','BalanceDue'));return n!==null&&n>0;}):data;
                    if(!selected.length){this.toastHandler('warning',missing&&sel.type==='debtors'?`No debtors identified; ${missing} record(s) have an unavailable balance.`:'No students owe a balance for the selected class and date.');return;}
                    const rows=selected.map((r,i)=>({rowNumber:i+1,studentIdentifier:esc(pick(r,'studentIdentifier','StudentIdentifier')),studentName:esc(pick(r,'studentName','StudentName')),studentClass:esc(pick(r,'studentClass','StudentClass')||cls.name),totalBillAmount:money(pick(r,'totalBillAmount','TotalBillAmount')),totalPaid:money(pick(r,'totalPaid','TotalPaid')),balanceDue:money(pick(r,'balanceDue','BalanceDue')),type:esc(pick(r,'type','Type'))}));
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignature','ShowSignature'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,reportTitle:pick(h,'title','Title')||title,CurrentDate:today(),asAtDate:sel.asAtDate,className:cls.name,rowCount:rows.length};
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows};this.reportPath=sel.type==='debtors'?'/ReportTemplates/school/studentDebtors.html':'/ReportTemplates/school/studentAccountStatus.html';this.reportTitle=title;this.showReport=true;
                    if(missing&&sel.type==='debtors')this.toastHandler('warning',`${missing} record(s) with unavailable balances were excluded from the debtors report.`);
                }catch(e){if(current()){console.error('Student account status report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the account status report.');}}
                finally{this.isLoading=false;}
            }
        },
        async mounted(){await this.loadClasses();}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
