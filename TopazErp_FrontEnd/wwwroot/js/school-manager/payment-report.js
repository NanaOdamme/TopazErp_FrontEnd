(() => {
    'use strict';
    const pick=(o,...ks)=>{for(const k of ks)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','data','Data','items','Items'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){let e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'No data found.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const rows=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    // Header/profile responses can contain either an object or a one-item result array.
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const number=v=>v!==''&&v!=null&&Number.isFinite(Number(v))?Number(v):null;
    const money=v=>{const n=number(v);return n===null?'N/A':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
    const date=v=>{const s=text(v);if(!s||s.startsWith('0001-01-01'))return '';const m=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);return m?`${m[3]}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m[2])-1]||m[2]}-${m[1]}`:s;};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const truth=v=>v===true||v===1||key(v)==='true';
    const guid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const zero='00000000-0000-0000-0000-000000000000';
    const types=[{id:'receipt',name:'Payment Receipts',path:'/ReportTemplates/school/paymentReceipt.html'},{id:'payments',name:'Payments',path:'/ReportTemplates/school/payments.html'},{id:'cancelled',name:'Cancelled Payments',path:'/ReportTemplates/school/cancelledPayments.html'}];
    const app=Vue.createApp({
        data(){return{reportType:'receipt',reportTypes:types,selectedPaymentIds:[],paymentSearch:'',payments:[],students:[],lookupLoading:false,lookupError:'',lookupSeq:0,startDate:'',endDate:'',academicYearId:'',termId:'',years:[],terms:[],isLoading:false,showReport:false,reportData:{},reportPath:'',reportTitle:'Payments',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);},
            termOptions(){return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text'))})).filter(x=>x.id&&x.name);},
            paymentLookup(){
                // The payment record supplies both identifiers; student bios are only
                // used for display. Ambiguous or incomplete ownership fails closed.
                const students=new Map();
                for(const x of this.students){const id=text(pick(x,'id','Id','studentId','StudentId'));if(!id)continue;const name=[pick(x,'firstName','FirstName'),pick(x,'otherName','OtherName'),pick(x,'lastName','LastName')].map(text).filter(Boolean).join(' ')||text(pick(x,'fullName','FullName','name','Name'));const reg=text(pick(x,'studentIdentifier','StudentIdentifier','regNo','RegNo','identifier','Identifier'));if(!students.has(key(id)))students.set(key(id),{name,reg});}
                const groups=new Map();let invalid=0;
                for(const x of this.payments){
                    const id=text(pick(x,'id','Id','paymentId','PaymentId')),studentId=text(pick(x,'studentId','StudentId'));
                    if(!guid.test(id)||key(id)===zero){invalid++;continue;}
                    const k=key(id);if(!groups.has(k))groups.set(k,[]);groups.get(k).push({id,studentId,raw:x});
                }
                const options=[];
                for(const group of groups.values()){
                    const first=group[0];
                    if(group.some(x=>!guid.test(x.studentId)||key(x.studentId)===zero||key(x.studentId)!==key(first.studentId))){invalid+=group.length;continue;}
                    const x=first.raw,student=students.get(key(first.studentId));
                    const studentLabel=student?[student.name||'Student',student.reg||''].filter(Boolean).join(' · '):`Student not found (ID ${first.studentId})`;
                    const batch=text(pick(x,'batchNumber','BatchNumber')),receipt=text(pick(x,'receiptNumber','ReceiptNumber','receiptNo','ReceiptNo')),when=date(pick(x,'paymentDate','PaymentDate'));
                    const paymentLabel=[batch?`Batch ${batch}`:'Payment',receipt?`Receipt ${receipt}`:'',when].filter(Boolean).join(' · ');
                    options.push({id:first.id,studentId:first.studentId,paymentLabel,studentLabel});
                }
                options.sort((a,b)=>a.paymentLabel.localeCompare(b.paymentLabel)||a.studentLabel.localeCompare(b.studentLabel));return{options,invalid};
            },
            paymentOptions(){return this.paymentLookup.options;},
            filteredPaymentOptions(){const q=key(this.paymentSearch);return this.paymentOptions.filter(x=>!q||key(x.paymentLabel).includes(q)||key(x.studentLabel).includes(q));}
        },
        watch:{reportType(){this.clearReport();},selectedPaymentIds:{handler(){this.clearReport();},deep:true},startDate(){this.clearReport();},endDate(){this.clearReport();},academicYearId(){this.clearReport();},termId(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){try{const [a,b]=await Promise.all([this.get('/SchoolManager/GetAcademicYears'),this.get('/jsonDataSample/terms.json?v='+Date.now())]);const e=errorInfo(a)||errorInfo(b);if(e)throw Error(e);this.years=rows(a);this.terms=rows(b);}catch(e){console.error(e);this.toastHandler('error','Unable to load academic years and terms.');}},
            async loadReceiptLookups(){
                const seq=++this.lookupSeq;
                this.lookupLoading=true;
                this.lookupError='';
                this.clearReport();
                try
                {
                    const [payments,students]=await Promise.all([this.get('/SchoolManager/GetSchPayments/'),this.get('/SchoolManager/GetStudentBios/')]);
                    const e=errorInfo(payments)||errorInfo(students);
                    if(e)throw Error(e);
                    if(seq!==this.lookupSeq)return;
                    const paymentList=rows(payments);
                    this.payments = paymentList.filter(x => !x.isCanceled);
                    this.students=rows(students);
                    this.selectedPaymentIds=[];
                }
                catch(e){if(seq===this.lookupSeq){console.error('Receipt lookups failed:',e);this.lookupError='Unable to load payments and students. Please retry.';this.toastHandler('error',this.lookupError);}}
                finally{if(seq===this.lookupSeq)this.lookupLoading=false;}
            },
            selectVisiblePayments(){const selected=new Set(this.selectedPaymentIds.map(key));for(const x of this.filteredPaymentOptions)selected.add(key(x.id));this.selectedPaymentIds=this.paymentOptions.filter(x=>selected.has(key(x.id))).map(x=>x.id);this.clearReport();},
            clearPayments(){this.selectedPaymentIds=[];this.clearReport();},
            parsePairs(){
                if(this.lookupLoading||this.lookupError)throw Error('Payment and student lookups must load successfully first.');
                if(!this.selectedPaymentIds.length)throw Error('Select at least one payment.');
                const map=new Map(this.paymentOptions.map(x=>[key(x.id),x]));const seen=new Set();
                return this.selectedPaymentIds.map(id=>{const k=key(id),p=map.get(k);if(!p||seen.has(k))throw Error('A selected payment is invalid or no longer available. Select again.');seen.add(k);return{paymentId:p.id,studentId:p.studentId};});
            },
            async getReportData(){
                if(this.isLoading)return;const type=types.find(x=>x.id===this.reportType);if(!type)return;let pairs=[];
                try{if(type.id==='receipt')pairs=this.parsePairs();else if(type.id==='payments'){if(!this.startDate||!this.endDate)throw Error('Select start and end dates.');if(this.startDate>this.endDate)throw Error('Start Date cannot be after End Date.');}else if(!this.academicYearId||!this.termId)throw Error('Select academic year and term.');}catch(e){this.toastHandler('warning',e.message);return;}
                const sel={type:type.id,startDate:this.startDate,endDate:this.endDate,academicYearId:this.academicYearId,termId:this.termId};this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                try{
                    const params=type.id==='payments'?{startDate:sel.startDate,endDate:sel.endDate}:{academicYearId:sel.academicYearId,termId:sel.termId};
                    const requests=type.id==='receipt'?pairs.map(p=>this.get('/SchoolManager/GetPaymentReceipts',{params:p})): [this.get(type.id==='payments'?'/SchoolManager/GetPayments':'/SchoolManager/GetCancelledPayment',{params})];
                    const [head,profile,...results]=await Promise.all([this.get('/SchoolManager/GetReportHeader',{params:{title:type.name}}),this.get('/SchoolManager/GetSchoolProfile'),...requests]);
                    if(seq!==this.requestSeq)return;
                    for(let i=0;i<results.length;i++){const e=errorInfo(results[i]);if(e)throw Error(type.id==='receipt'?`Receipt ${i+1}: ${e}`:e);}
                    const e=errorInfo(head)||errorInfo(profile);if(e)throw Error(e);
                    const h=this.header(object(head),object(profile),type.name);
                    if(!h.schoolName)this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    if(type.id==='receipt'){
                        const receipts=[];results.forEach((raw,i)=>{let v=unwrap(raw);let list=Array.isArray(v)?v:(v&&typeof v==='object'?[v]:[]);if(!list.length||list.some(r=>!text(pick(r,'receiptNo','ReceiptNo'))&&!text(pick(r,'studentName','StudentName'))))throw Error(`Receipt ${i+1}: no receipt data returned.`);list.forEach(r=>receipts.push({...h,...this.receipt(r)}));});
                        this.reportData={receipts};
                    }else{
                        const source=rows(results[0]);if(!source.length)throw Error('No payments found for the selected criteria.');
                        const mapped=source.map((r,i)=>this.paymentRow(r,i,type.id));
                        const totals=new Map();for(const r of source){const currency=text(pick(r,'currencyCode','CurrencyCode','currencyName','CurrencyName'));const amount=number(pick(r,type.id==='payments'?'paidAmount':'amount',type.id==='payments'?'PaidAmount':'Amount'));if(currency&&key(currency)!=='n/a'&&amount!==null)totals.set(currency,(totals.get(currency)||0)+amount);}
                        this.reportData={...h,startDate:esc(date(sel.startDate)),endDate:esc(date(sel.endDate)),academicYearName:esc(this.yearOptions.find(x=>key(x.id)===key(sel.academicYearId))?.name||''),termName:esc(this.termOptions.find(x=>key(x.id)===key(sel.termId))?.name||''),rowCount:mapped.length,totals:esc(Array.from(totals,([c,n])=>`${c}: ${money(n)}`).join(' | ')||'N/A'),rows:mapped};
                    }
                    this.reportPath=type.path;this.reportTitle=type.name;this.showReport=true;
                }catch(e){if(seq===this.requestSeq){console.error('Payment report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate report.');}}finally{this.isLoading=false;}
            },
            header(h,p,title){const sig=pick(h,'signature','Signature');const show=truth(pick(p,'showSignatureOnReceipt','ShowSignatureOnReceipt'))&&!!sig;const raw={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),signature:show?image(sig):pixel,signatureHeight:show?60:0,signatureLine:show?'1px solid #333':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?24:0,reportTitle:pick(h,'title','Title')||title,CurrentDate:date(new Date().toISOString())};return Object.fromEntries(Object.entries(raw).map(([k,v])=>[k,esc(v)]));},
            receipt(r){const fields=['studentName','regNo','className','userName','currencyName','currencyCode','amountInWords','modeOfPayment','chequeNo','bankDetail','receiptNo','period','description'];const out={};for(const k of fields)out[k]=esc(pick(r,k,k[0].toUpperCase()+k.slice(1)));out.paymentDate=esc(date(pick(r,'paymentDate','PaymentDate')));out.paidAmount=money(pick(r,'paidAmount','PaidAmount'));out.balance=money(pick(r,'balance','Balance'));return out;},
            paymentRow(r,i,type){const get=k=>esc(pick(r,k,k[0].toUpperCase()+k.slice(1)));return{rowNumber:i+1,studentName:get('studentName'),regNo:get('regNo'),className:get('className'),paymentDate:esc(date(pick(r,'paymentDate','PaymentDate'))),receiptNo:get('receiptNo'),currency:esc(pick(r,'currencyCode','CurrencyCode','currencyName','CurrencyName')),amount:money(pick(r,type==='payments'?'paidAmount':'amount',type==='payments'?'PaidAmount':'Amount')),paymentMethod:esc(pick(r,'modeOfPayment','ModeOfPayment','paymentMethod','PaymentMethod')),chequeNo:get('chequeNo'),bankDetail:get('bankDetail'),userName:get('userName'),balance:money(pick(r,'balance','Balance')),cancelledDate:get('cancelledDate'),cancelledBy:get('cancelledBy')};}
        },
        async mounted(){await Promise.all([this.loadFilters(),this.loadReceiptLookups()]);}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
