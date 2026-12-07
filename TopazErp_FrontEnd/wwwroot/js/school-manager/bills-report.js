(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const truth=v=>v===true||v===1||key(v)==='true';
    const num=v=>Number.isFinite(Number(v))?Number(v):0;
    const id=v=>text(pick(v,'id','Id'));
    const list=v=>{if(!v)return [];if(Array.isArray(v))return v;for(const k of ['result','Result','items','Items','data','Data'])if(v[k]!==undefined)return list(v[k]);return typeof v==='object'?(Object.values(v).find(Array.isArray)||[]):[];};
    const obj=v=>{if(!v)return {};if(Array.isArray(v))return v[0]||{};for(const k of ['result','Result','data','Data'])if(v[k]!==undefined)return obj(v[k]);return v;};
    const errorInfo=v=>{
        if(!v||Array.isArray(v)||typeof v!=='object')return '';
        if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const err=pick(v,'message','Message','error','Error');return text(typeof err==='object'?pick(err,'message','Message'):err)||'No data found.';}
        for(const k of ['result','Result','data','Data'])if(v[k]!==undefined){const found=errorInfo(v[k]);if(found)return found;}
        return '';
    };
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^data:|^https?:\/\//i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const months=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
    const pad=n=>String(n).padStart(2,'0');
    const displayDate=v=>{
        if(!v)return '';const s=text(v);if(/^0001-01-01/.test(s))return '';
        const iso=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);if(iso){const m=Number(iso[2]);return m>=1&&m<=12?`${iso[3]}-${months[m-1]}-${iso[1]}`:s;}
        const dotnet=/\/Date\((-?\d+)/.exec(s);if(dotnet){const d=new Date(Number(dotnet[1]));if(!isNaN(d.getTime()))return `${pad(d.getDate())}-${months[d.getMonth()]}-${d.getFullYear()}`;}
        return s;
    };
    const today=()=>{const d=new Date();return `${pad(d.getDate())}-${months[d.getMonth()]}-${d.getFullYear()}`;};
    const isoDate = date => {
        if (date === null || date === undefined || date === '') return '';
        if (typeof date === 'string') {
            const raw = date.trim();
            if (!raw) return '';
            if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
            const ms = /\/Date\((-?\d+)/.exec(raw);
            if (ms) {
                const d = new Date(Number(ms[1]));
                return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
            }
            const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(raw);
            if (dmy) return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
        }
        const d = date instanceof Date ? date : new Date(date);
        if (Number.isNaN(d.getTime())) return '';
        const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
        return local.toISOString().slice(0, 10);
    };
    const money=v=>num(v).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const sum=(rows,field)=>rows.reduce((a,r)=>a+num(r[field]),0);
    const feeEndpoints={1:'/SchoolManager/GetFeesDescriptions/',2:'/SchoolManager/GetSupplementaryItems/',3:'/SchoolManager/GetBoardingItems/'};
    const billTypes=[{id:1,name:'Standard'},{id:2,name:'Supplementary'},{id:3,name:'Boarding'}];
    const EMPTY_GUID='00000000-0000-0000-0000-000000000000';
    const endpoints={byClass:'/SchoolManager/GetBillByClass',years:'/SchoolManager/GetAcademicYears',terms:'/jsonDataSample/terms.json',classes:'/SchoolManager/GetLevelClasses',header:'/SchoolManager/GetReportHeader',profile:'/SchoolManager/GetSchoolProfile',student:'/SchoolManager/GetStudentBillsReport',cancelled:'/SchoolManager/GetCancelledBills',reconciliation:'/SchoolManager/BillReconciliation',summary:'/SchoolManager/BillReconciliationSummary'};
    const types=[{id:'byClass',name:'Bill by Class',path:'/ReportTemplates/school/billByClass.html'},
        {id:'student',name:'Student Bills',path:'/ReportTemplates/school/studentBills.html'},
        {id:'cancelled',name:'Cancelled Bills',path:'/ReportTemplates/school/cancelledBills.html'},
        {id:'reconciliation',name:'Bill Reconciliation',path:'/ReportTemplates/school/billReconciliation.html'},
        {id:'summary',name:'Bill Reconciliation Summary',path:'/ReportTemplates/school/billReconciliationSummary.html'}];
    const app=Vue.createApp({
        data(){
            return {
                reportType:'student', 
                reportTypes:types,
                academicYearId:'',
                termId:'',
                classId:'',
                billTypeId:'',
                feeItemId:'',
                feeItemsByType:{},
                isLoadingFeeItems:false,
                feeLoadSeq:0,
                billTypes,
                startDate:isoDate(new Date()),
                endDate:isoDate(new Date()),
                years:[],
                terms:[],
                classes:[],
                isLoading:false,
                showReport:false,
                reportPath:'',
                reportTitle:'Bills Report',
                reportData:{},
                viewerColor:'#0645e7'
            };
            },
        computed:{
            feeItemOptions(){return this.feeItemsByType[String(this.billTypeId)]||[];},
            isDateReport(){return this.reportType==='reconciliation';},
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName','title','Title'))})).filter(x=>x.id&&x.name);},
            termOptions(){return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id&&x.name);},
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));}
        },
        watch:{reportType(){this.clearReport();if(this.reportType==='byClass'&&this.billTypeId)this.loadFeeItems();},billTypeId(){this.feeItemId='';this.clearReport();if(this.reportType==='byClass'&&this.billTypeId)this.loadFeeItems();},feeItemId(){this.clearReport();},academicYearId(){this.clearReport();},termId(){this.clearReport();},classId(){this.clearReport();},startDate(){this.clearReport();},endDate(){this.clearReport();}},
        methods:{
            clearReport(){this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:5000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){try{
                const [years,terms,classes]=await Promise.all([this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`),this.get(endpoints.classes)]);
                this.years=list(years);this.terms=list(terms);this.classes=list(classes);
            }catch(e){console.error('Bills report filters failed:',e);this.toastHandler('error','Unable to load bill report filters.');}},
            async loadFeeItems(force=false){
                const type=String(this.billTypeId),url=feeEndpoints[type];
                if(!url)return;
                if(!force&&Object.prototype.hasOwnProperty.call(this.feeItemsByType,type)){
                    // Invalidate a previous request when the selected type changes.
                    this.feeLoadSeq++;this.isLoadingFeeItems=false;return;
                }
                const seq=++this.feeLoadSeq;this.isLoadingFeeItems=true;
                try{
                    const response=await this.get(url);
                    const message=errorInfo(response);if(message)throw new Error(message);
                    const values=list(response).map(x=>({id:text(pick(x,'id','Id')),name:text(pick(x,'name','Name','description','Description','itemName','ItemName'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));
                    if(seq===this.feeLoadSeq && String(this.billTypeId)===type)this.feeItemsByType={...this.feeItemsByType,[type]:values};
                }catch(e){
                    console.error('Fee item lookup failed:',e);
                    if(seq===this.feeLoadSeq)this.toastHandler('error','Unable to load fee items for this bill type. Please retry.');
                }finally{if(seq===this.feeLoadSeq)this.isLoadingFeeItems=false;}
            },
            async getReportData(){
                const type=types.find(x=>x.id===this.reportType);if(!type){this.toastHandler('warning','Select a report type.');return;}
                if(type.id==='reconciliation'){
                    if(!this.startDate||!this.endDate){this.toastHandler('warning','Please select Start Date and End Date.');return;}
                    if(this.startDate>this.endDate){this.toastHandler('warning','Start Date cannot be after End Date.');return;}
                }else{
                    if(!this.academicYearId||!this.termId){this.toastHandler('warning','Please select Academic Year and Term.');return;}
                    if((type.id==='student'||type.id==='byClass')&&!this.classId){this.toastHandler('warning','Please select Class for this report.');return;}
                    if(type.id==='byClass'){
                        if(!feeEndpoints[String(this.billTypeId)]){this.toastHandler('warning','Please select a Bill Type.');return;}
                        if(this.isLoadingFeeItems){this.toastHandler('warning','Please wait for fee items to load.');return;}
                        if(!this.feeItemId||same(this.feeItemId,EMPTY_GUID)||!this.feeItemOptions.some(x=>same(x.id,this.feeItemId))){this.toastHandler('warning','Please select a fee item for this bill type.');return;}
                    }
                }
                if(this.isLoading)return;
                const sel={type:type.id,yearId:this.academicYearId,termId:this.termId,classId:this.classId,billTypeId:this.billTypeId,feeItemId:this.feeItemId,startDate:this.startDate,endDate:this.endDate};
                const params=type.id==='reconciliation'?{startDate:sel.startDate,endDate:sel.endDate}:type.id==='byClass'?{classId:sel.classId,academicYearId:sel.yearId,termId:sel.termId,billTypeId:Number(sel.billTypeId),feeItemId:sel.feeItemId}:type.id==='student'?{academicYearId:sel.yearId,termId:sel.termId,classId:sel.classId}:{academicYearId:sel.yearId,termId:sel.termId};
                this.isLoading=true;this.clearReport();
                try{
                    const [raw,head,profile]=await Promise.all([this.get(endpoints[type.id],{params}),this.get(endpoints.header,{params:{title:type.name}}),this.get(endpoints.profile)]);
                    if(sel.type!==this.reportType||sel.yearId!==this.academicYearId||sel.termId!==this.termId||sel.classId!==this.classId||sel.billTypeId!==this.billTypeId||sel.feeItemId!==this.feeItemId||sel.startDate!==this.startDate||sel.endDate!==this.endDate)return;
                    const message=errorInfo(raw);if(message){this.toastHandler('warning',message);return;}
                    const rows=list(raw);if(!rows.length){this.toastHandler('warning','No bills found for the selected criteria.');return;}
                    this.buildReport(sel,type,rows,obj(head),obj(profile));
                }catch(e){console.error('Bills report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||'Unable to load the bill report.');}
                finally{this.isLoading=false;}
            },
            buildReport(sel,type,data,header,profile){
                // Different endpoints return different row shapes. Never infer bill
                // numbers or payment fields when the endpoint does not provide them.
                let rows=data.map(x=>({studentName:text(pick(x,'studentName','StudentName')),regNo:text(pick(x,'regNo','RegNo')),className:text(pick(x,'className','ClassName')),period:text(pick(x,'period','Period')),
                    billDate:displayDate(pick(x,'billDate','BillDate')),amount:num(pick(x,'amount','Amount')),billNumber:text(pick(x,'billNumber','BillNumber')),cancelBy:text(pick(x,'cancelBy','CancelBy')),cancelDate:displayDate(pick(x,'cancelDate','CancelDate')),
                    totalBilled:num(pick(x,'totalBilled','TotalBilled')),totalStudents:num(pick(x,'totalStudents','TotalStudents')),billType:text(pick(x,'billType','BillType')),billScope:text(pick(x,'billScope','BillScope')),
                    feeItemName:text(pick(x,'feeItemName','FeeItemName')),description:text(pick(x,'description','Description')),discountAmount:num(pick(x,'discountAmount','DiscountAmount')),discountPercentage:num(pick(x,'discountPercentage','DiscountPercentage')),amountPaid:num(pick(x,'amountPaid','AmountPaid')),balance:num(pick(x,'balance','Balance')),percentage:num(pick(x,'percentage','Percentage')),feeType:text(pick(x,'feeType','FeeType'))}));
                if(type.id==='student'||type.id==='byClass')rows.sort((a,b)=>a.studentName.localeCompare(b.studentName)||a.feeItemName.localeCompare(b.feeItemName));
                const totalDiscount=sum(rows,'discountAmount'),totalAmount=sum(rows,'amount'),totalBilled=sum(rows,'totalBilled'),totalPaid=sum(rows,'amountPaid'),totalBalance=sum(rows,'balance');
                const sig=pick(header,'signature','Signature'),show=truth(pick(profile,'showSignature','ShowSignature'))&&!!sig;
                const h={schoolName:pick(header,'schoolName','SchoolName'),phoneNo:pick(header,'phoneNo','PhoneNo'),address:pick(header,'address','Address'),email:pick(header,'email','Email'),companyLogo:image(pick(header,'companyLogo','CompanyLogo')),
                    signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureCaption:show?'Authorised Signature':'',signatureLine:show?'1px solid #1f1f1f':'none',signatureMargin:show?36:0,
                    reportTitle:pick(header,'title','Title')||type.name,CurrentDate:today(),currencyName:pick(header,'currencyName','CurrencyName'),rowCount:rows.length,
                    academicYearName:this.yearOptions.find(y=>same(y.id,sel.yearId))?.name||'',termName:this.termOptions.find(t=>same(t.id,sel.termId))?.name||'',className:this.classOptions.find(c=>same(c.id,sel.classId))?.name||'',startDate:displayDate(sel.startDate),endDate:displayDate(sel.endDate),
                    billTypeName:this.billTypes.find(b=>Number(b.id)===Number(sel.billTypeId))?.name||'',feeItemName:this.feeItemOptions.find(f=>same(f.id,sel.feeItemId))?.name||'',
                    totalDiscount:money(totalDiscount),totalAmount:money(totalAmount),totalBilled:money(totalBilled),totalPaid:money(totalPaid),totalBalance:money(totalBalance)};
                this.reportPath=type.path;this.reportTitle=type.name;
                this.reportData={...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,esc(v)])),rows:rows.map((r,i)=>({rowNumber:i+1,
                        studentName:esc(r.studentName),regNo:esc(r.regNo),className:esc(r.className),period:esc(r.period),billDate:esc(r.billDate),amount:money(r.amount),billNumber:esc(r.billNumber),cancelBy:esc(r.cancelBy),cancelDate:esc(r.cancelDate),
                        totalBilled:money(r.totalBilled),totalStudents:r.totalStudents,billType:esc(r.billType),billScope:esc(r.billScope),feeItemName:esc(r.feeItemName),description:esc(r.description),discountAmount:money(r.discountAmount),discountPercentage:esc(String(r.discountPercentage)),amountPaid:money(r.amountPaid),balance:money(r.balance),percentage:esc(String(r.percentage)),feeType:esc(r.feeType)}))};
                this.showReport=true;
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
