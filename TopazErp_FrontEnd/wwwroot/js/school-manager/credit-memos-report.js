(() => {
    'use strict';
    const pick=(o,...ks)=>{for(const k of ks)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const emptyGuid='00000000-0000-0000-0000-000000000000';
    const hasId=v=>!!text(v)&&key(v)!==emptyGuid;
    const bool=v=>{if(v===true||v===1||['true','1'].includes(key(v)))return true;if(v===false||v===0||['false','0'].includes(key(v)))return false;return null;};
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const list=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const number=v=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
    const money=v=>{const n=number(v);return n===null?'N/A':n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});};
    const dateKey=v=>{const s=text(v);if(!s||s.startsWith('0001-01-01'))return '';const iso=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);if(iso){const y=Number(iso[1]),m=Number(iso[2]),day=Number(iso[3]),d=new Date(0);d.setUTCFullYear(y,m-1,day);d.setUTCHours(0,0,0,0);return d.getUTCFullYear()===y&&d.getUTCMonth()===m-1&&d.getUTCDate()===day?`${iso[1]}-${iso[2]}-${iso[3]}`:'';}const match=/\/Date\((-?\d+)/.exec(s);if(match){const d=new Date(Number(match[1]));if(!isNaN(d.getTime()))return `${d.getUTCFullYear()}-${String(d.getUTCMonth()+1).padStart(2,'0')}-${String(d.getUTCDate()).padStart(2,'0')}`;}return '';};
    const displayDate=v=>{const s=dateKey(v);if(!s)return text(v).startsWith('0001-01-01')?'':text(v);const [y,m,d]=s.split('-');return `${d}-${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][Number(m)-1]||m}-${y}`;};
    const displayDateTime=v=>{const s=text(v),d=displayDate(s);if(!d)return '';const m=/^\d{4}-\d{2}-\d{2}[T ](\d{2}:\d{2}(?::\d{2})?)/.exec(s);return m?`${d} ${m[1]}`:d;};
    const today=()=>{const d=new Date();return displayDate(`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const studentName=s=>[pick(s,'firstName','FirstName'),pick(s,'otherName','OtherName'),pick(s,'lastName','LastName')].map(text).filter(Boolean).join(' ')||text(pick(s,'fullName','FullName','name','Name'));
    const studentCode=s=>text(pick(s,'studentIdentifier','StudentIdentifier','regNo','RegNo','identifier','Identifier'));
    const types=[{id:'summary',name:'Credit Memos Summary',path:'/ReportTemplates/school/creditMemosSummary.html'},
        {id:'student',name:'Credit Memos by Student',path:'/ReportTemplates/school/creditMemosByStudent.html'},
        {id:'cancelled',name:'Cancelled Credit Memos',path:'/ReportTemplates/school/cancelledCreditMemos.html'}];
    const app=Vue.createApp({
        data(){return{reportType:'summary',reportTypes:types,academicYearId:'',termId:'',classId:'',startDate:'',endDate:'',studentScope:'all',selectedStudentIds:[],studentSearch:'',years:[],terms:[],classes:[],students:[],currencies:[],memos:[],lookupLoading:false,lookupError:'',lookupSeq:0,isLoading:false,showReport:false,reportData:{},reportPath:'',reportTitle:'Credit Memos',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);},
            termOptions(){return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id&&x.name);},
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            studentOptions(){
                const ids=new Map();for(const m of this.memos){const sid=text(pick(m,'studentId','StudentId'));if(!hasId(sid)||bool(pick(m,'isCanceled','IsCanceled','isCancelled','IsCancelled'))!==false||(this.classId&&!same(pick(m,'classId','ClassId'),this.classId)))continue;ids.set(key(sid),sid);}
                return [...ids.values()].map(sid=>{const s=this.students.find(x=>same(pick(x,'id','Id','studentId','StudentId'),sid));return{id:sid,name:studentName(s)||`Unknown student (${sid})`,identifier:studentCode(s)};}).sort((a,b)=>a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
            },
            filteredStudentOptions(){const q=key(this.studentSearch);return this.studentOptions.filter(s=>!q||key(s.name).includes(q)||key(s.identifier).includes(q));}
        },
        watch:{reportType(){this.clearReport();},academicYearId(){this.clearReport();},termId(){this.clearReport();},classId(){this.selectedStudentIds=[];this.studentSearch='';this.clearReport();},startDate(){this.clearReport();},endDate(){this.clearReport();},studentScope(){this.clearReport();},selectedStudentIds:{handler(){this.clearReport();},deep:true}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            selectVisibleStudents(){const selected=new Set(this.selectedStudentIds.map(key));for(const x of this.filteredStudentOptions)selected.add(key(x.id));this.selectedStudentIds=this.studentOptions.filter(x=>selected.has(key(x.id))).map(x=>x.id);this.clearReport();},
            clearStudents(){this.selectedStudentIds=[];this.clearReport();},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6500,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadLookups(){
                const seq=++this.lookupSeq;this.lookupLoading=true;this.lookupError='';this.clearReport();
                try{
                    const values=await Promise.all(['/SchoolManager/GetAcademicYears','/jsonDataSample/terms.json?v='+Date.now(),'/SchoolManager/GetLevelClasses','/SchoolManager/GetStudentBios','/SharedResource/GetCurrencies/','/SchoolManager/GetSchCreditMemos'].map(u=>this.get(u)));
                    const error=values.map(errorInfo).find(Boolean);if(error)throw Error(error);if(seq!==this.lookupSeq)return;
                    [this.years,this.terms,this.classes,this.students,this.currencies,this.memos]=values.map(list);this.selectedStudentIds=[];
                }catch(e){if(seq===this.lookupSeq){console.error('Credit memo lookup failed:',e);this.lookupError='Unable to load credit memo filters and lookups. Please retry.';this.toastHandler('error',this.lookupError);}}
                finally{if(seq===this.lookupSeq)this.lookupLoading=false;}
            },
            labelForCurrency(currencyId){
                if(!hasId(currencyId))return 'Unknown currency';
                const c=this.currencies.find(x=>same(pick(x,'id','Id','currencyId','CurrencyId'),currencyId));
                const label=x=>{const code=text(pick(x,'currencyCode','CurrencyCode','code','Code')),name=text(pick(x,'currencyName','CurrencyName','name','Name'));return [code,name].filter((v,i,a)=>v&&a.findIndex(y=>key(y)===key(v))===i).join(' - ');};
                const name=label(c);if(!name)return `Currency ${text(currencyId)}`;
                const ambiguous=this.currencies.some(x=>hasId(pick(x,'id','Id','currencyId','CurrencyId'))&&!same(pick(x,'id','Id','currencyId','CurrencyId'),currencyId)&&key(label(x))===key(name));
                return ambiguous?`${name} (${text(currencyId)})`:name;
            },
            async getReportData(){
                if(this.isLoading)return;
                const type=types.find(x=>x.id===this.reportType);if(!type)return;
                if(this.lookupLoading||this.lookupError){this.toastHandler('warning','Load report lookups successfully before generating.');return;}
                if((this.startDate&&!this.endDate)||(!this.startDate&&this.endDate)){this.toastHandler('warning','Select both start and end dates, or leave both blank.');return;}
                if(this.startDate&&this.startDate>this.endDate){this.toastHandler('warning','Start Date cannot be after End Date.');return;}
                if(type.id==='student'&&this.studentScope==='selected'&&!this.selectedStudentIds.length){this.toastHandler('warning','Select at least one student.');return;}
                const sel={type:type.id,yearId:this.academicYearId,termId:this.termId,classId:this.classId,startDate:this.startDate,endDate:this.endDate,scope:this.studentScope,ids:[...this.selectedStudentIds]};
                this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                try{
                    const [raw,header,profile]=await Promise.all([this.get('/SchoolManager/GetSchCreditMemos'),this.get('/SchoolManager/GetReportHeader',{params:{title:type.name}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(seq!==this.requestSeq||sel.type!==this.reportType||sel.yearId!==this.academicYearId||sel.termId!==this.termId||sel.classId!==this.classId||sel.startDate!==this.startDate||sel.endDate!==this.endDate||sel.scope!==this.studentScope||JSON.stringify(sel.ids)!==JSON.stringify(this.selectedStudentIds))return;
                    const err=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(err){this.toastHandler('warning',err);return;}
                    const all=list(raw),selected=new Set(sel.ids.map(key));let unknownStatus=0,badDates=0;
                    const matches=all.filter(m=>{
                        if(sel.yearId&&!same(pick(m,'academicYearId','AcademicYearId'),sel.yearId))return false;
                        if(sel.termId&&!same(pick(m,'termId','TermId'),sel.termId))return false;
                        if(sel.classId&&!same(pick(m,'classId','ClassId'),sel.classId))return false;
                        if(type.id==='student'&&sel.scope==='selected'&&!selected.has(key(pick(m,'studentId','StudentId'))))return false;
                        if(sel.startDate){const date=dateKey(pick(m,'date','Date'));if(!date){badDates++;return false;}if(date<sel.startDate||date>sel.endDate)return false;}
                        const canceled=bool(pick(m,'isCanceled','IsCanceled','isCancelled','IsCancelled'));if(canceled===null){unknownStatus++;return false;}
                        if(canceled!==(type.id==='cancelled'))return false;
                        return true;
                    });
                    if(unknownStatus||badDates)this.toastHandler('warning',`${unknownStatus} record(s) with unknown cancellation status and ${badDates} with an invalid memo date were excluded.`);
                    if(!matches.length){this.toastHandler('warning','No credit memos found for the selected criteria.');return;}
                    const records=matches.map((m,index)=>{
                        const sid=text(pick(m,'studentId','StudentId')),cid=text(pick(m,'classId','ClassId')),curr=text(pick(m,'currencyId','CurrencyId'));
                        const student=this.students.find(x=>same(pick(x,'id','Id','studentId','StudentId'),sid));
                        const klass=this.classOptions.find(x=>same(x.id,cid));
                        return{sourceIndex:index,studentId:sid,classId:cid,currencyId:curr,studentName:studentName(student)||(hasId(sid)?`Unknown student (${sid})`:'Unknown student'),regNo:studentCode(student),className:klass?.name||(hasId(cid)?`Class ${cid}`:'Unknown class'),currencyName:this.labelForCurrency(curr),
                            date:displayDate(pick(m,'date','Date')),dateKey:dateKey(pick(m,'date','Date')),receiptNumber:text(pick(m,'receiptNumber','ReceiptNumber')),batchNumber:text(pick(m,'batchNumber','BatchNumber')),description:text(pick(m,'description','Description')),
                            amountDue:number(pick(m,'amountDue','AmountDue')),amountToCredit:number(pick(m,'amountToCredit','AmountToCredit')),posted:bool(pick(m,'isPosted','IsPosted')),processed:bool(pick(m,'isProcessed','IsProcessed')),
                            canceledBy:text(pick(m,'canceledBy','CanceledBy','cancelledBy','CancelledBy')),canceledDate:displayDateTime(pick(m,'canceledDate','CanceledDate','cancelledDate','CancelledDate'))};
                    });
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=bool(pick(p,'showSignature','ShowSignature'))===true&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||type.name,CurrentDate:today(),academicYearName:this.yearOptions.find(x=>same(x.id,sel.yearId))?.name||'All years',termName:this.termOptions.find(x=>same(x.id,sel.termId))?.name||'All terms',className:this.classOptions.find(x=>same(x.id,sel.classId))?.name||'All classes',
                        dateRange:sel.startDate?`${displayDate(sel.startDate)} – ${displayDate(sel.endDate)}`:'All dates',studentScopeLabel:type.id==='student'?(sel.scope==='all'?'All students':`${sel.ids.length} selected student(s)`):'',rowCount:records.length};
                    let outRows,totalsTable='';
                    if(type.id==='summary'){
                        const groups=this.group(records,r=>[key(r.classId)||'unknown',key(r.currencyId)||'unknown']);
                        outRows=groups.map((g,i)=>({rowNumber:i+1,className:esc(g.records[0].className),currencyName:esc(g.records[0].currencyName),memoCount:g.records.length,totalCredit:hasId(g.records[0].currencyId)?this.groupAmount(g.records):'N/A'}));
                    }else{
                        records.sort(type.id==='student'?(a,b)=>a.studentName.localeCompare(b.studentName)||key(a.studentId).localeCompare(key(b.studentId))||key(a.currencyId).localeCompare(key(b.currencyId))||a.dateKey.localeCompare(b.dateKey):
                            (a,b)=>b.dateKey.localeCompare(a.dateKey)||a.studentName.localeCompare(b.studentName));
                        outRows=records.map((r,i)=>({rowNumber:i+1,studentName:esc(r.studentName),regNo:esc(r.regNo),className:esc(r.className),currencyName:esc(r.currencyName),date:esc(r.date),receiptNumber:esc(r.receiptNumber),batchNumber:esc(r.batchNumber),description:esc(r.description),
                            amountDue:money(r.amountDue),amountToCredit:money(r.amountToCredit),posted:r.posted===null?'Unknown':r.posted?'Yes':'No',processed:r.processed===null?'Unknown':r.processed?'Yes':'No',canceledBy:esc(r.canceledBy),canceledDate:esc(r.canceledDate)}));
                        const groups=type.id==='student'?this.group(records,r=>[hasId(r.studentId)?key(r.studentId):`unknown-${r.sourceIndex}`,key(r.currencyId)||'unknown']):this.group(records,r=>[key(r.currencyId)||'unknown']);
                        totalsTable=this.totalsTable(groups,type.id==='student');
                    }
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows:outRows,totalsTable};this.reportPath=type.path;this.reportTitle=type.name;this.showReport=true;
                }catch(e){if(seq===this.requestSeq){console.error('Credit memo report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the credit memo report.');}}
                finally{this.isLoading=false;}
            },
            group(records,makeKey){const map=new Map();for(const r of records){const k=JSON.stringify(makeKey(r));if(!map.has(k))map.set(k,{records:[]});map.get(k).records.push(r);}return [...map.values()].sort((a,b)=>a.records[0].className.localeCompare(b.records[0].className)||a.records[0].studentName.localeCompare(b.records[0].studentName)||a.records[0].currencyName.localeCompare(b.records[0].currencyName));},
            groupAmount(records){return records.some(r=>r.amountToCredit===null)?'N/A':money(records.reduce((s,r)=>s+r.amountToCredit,0));},
            totalsTable(groups,byStudent){
                const headings=byStudent?'<th>Student ID</th><th>Student</th><th>Currency</th><th class="num">Memos</th><th class="num">Total Credit</th>':'<th>Currency</th><th class="num">Memos</th><th class="num">Total Credit</th>';
                const body=groups.map(g=>{const r=g.records[0],amount=hasId(r.currencyId)?this.groupAmount(g.records):'N/A';return '<tr>'+(byStudent?`<td>${esc(r.regNo)}</td><td>${esc(r.studentName)}</td>`:'')+`<td>${esc(r.currencyName)}</td><td class="num">${g.records.length}</td><td class="num">${esc(amount)}</td></tr>`;}).join('');
                return `<table class="report-table"><thead><tr>${headings}</tr></thead><tbody>${body}</tbody></table>`;
            }
        },
        async mounted(){await this.loadLookups();}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
