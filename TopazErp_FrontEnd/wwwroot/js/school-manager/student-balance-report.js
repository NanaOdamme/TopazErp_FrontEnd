(() => {
    'use strict';
    const pad=v=>String(v).padStart(2,'0');
    const isoDate=date=>{
        if(date===null||date===undefined||date==='')return '';
        if(typeof date==='string'){
            const raw=date.trim();if(!raw||raw.startsWith('0001-01-01'))return '';
            if(/^\d{4}-\d{2}-\d{2}/.test(raw))return raw.slice(0,10);
            const ms=/\/Date\((-?\d+)/.exec(raw);if(ms){const d=new Date(Number(ms[1]));return Number.isNaN(d.getTime())?'':`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;}
            const months={jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12'};
            const mon=/^(\d{1,2})[/-]([a-z]{3})[/-](\d{4})$/i.exec(raw);if(mon&&months[mon[2].toLowerCase()])return `${mon[3]}-${months[mon[2].toLowerCase()]}-${pad(mon[1])}`;
            const dmy=/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})/.exec(raw);if(dmy)return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
        }
        const d=date instanceof Date?date:new Date(date);if(Number.isNaN(d.getTime()))return '';
        return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
    };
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
    const money=v=>{if(v===null||v===undefined||text(v)==='')return 'N/A';const n=Number(v);if(!Number.isFinite(n))return 'N/A';const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return n<0?`(${s})`:s;};
    const studentId=s=>text(pick(s,'id','Id','studentId','StudentId'));
    const studentName=s=>[pick(s,'firstName','FirstName'),pick(s,'otherName','OtherName'),pick(s,'lastName','LastName')].map(text).filter(Boolean).join(' ')||text(pick(s,'fullName','FullName','name','Name'));
    const studentCode=s=>text(pick(s,'studentIdentifier','StudentIdentifier','regNo','RegNo'));
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const emptyGuid='00000000-0000-0000-0000-000000000000';
    const guid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const app=Vue.createApp({
        data(){return{reportType:'student',classId:'',studentScope:'all',selectedStudentIds:[],studentSearch:'',startDate:isoDate(new Date()),classes:[],students:[],filtersLoading:false,filtersError:'',classesError:'',isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/studentBalance.html',reportTitle:'Student Balance Report',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            studentOptions(){const seen=new Set();return this.students.filter(x=>!this.classId||same(pick(x,'classId','ClassId'),this.classId)).map(x=>({id:studentId(x),name:studentName(x)||'Student',identifier:studentCode(x)})).filter(x=>{const k=key(x.id);if(!k||k===emptyGuid||seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>a.name.localeCompare(b.name)||a.identifier.localeCompare(b.identifier));},
            filteredStudentOptions(){const q=key(this.studentSearch);return this.studentOptions.filter(s=>!q||key(s.name).includes(q)||key(s.identifier).includes(q));}
        },
        watch:{reportType(){this.clearReport();},classId(){this.selectedStudentIds=[];this.studentSearch='';this.clearReport();},studentScope(){this.clearReport();},selectedStudentIds:{handler(){this.clearReport();},deep:true},startDate(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            selectVisibleStudents(){const ids=new Set(this.selectedStudentIds.map(key));for(const s of this.filteredStudentOptions)ids.add(key(s.id));this.selectedStudentIds=this.studentOptions.filter(s=>ids.has(key(s.id))).map(s=>s.id);this.clearReport();},
            clearStudents(){this.selectedStudentIds=[];this.clearReport();},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){
                if(this.filtersLoading)return;this.filtersLoading=true;this.filtersError='';this.classesError='';
                const values=await Promise.allSettled([this.get('/SchoolManager/GetStudentBios'),this.get('/SchoolManager/GetLevelClasses')]);
                const failed=(result)=>result.status==='rejected'||!!errorInfo(result.value);
                if(failed(values[0])){this.students=[];this.filtersError='Unable to load students.';}else this.students=list(values[0].value);
                if(failed(values[1])){this.classes=[];this.classesError='Unable to load classes.';}else this.classes=list(values[1].value);
                if(this.filtersError||this.classesError)this.toastHandler('error',[this.filtersError,this.classesError].filter(Boolean).join(' '));
                this.filtersLoading=false;
            },
            async getReportData(){
                if(this.isLoading)return;
                if(this.reportType==='class')return this.getClassBalanceReport();
                if(this.reportType!=='student'){this.toastHandler('warning','Select a report type.');return;}
                if(this.filtersLoading||this.filtersError||this.classesError){this.toastHandler('warning','Load the student and class filters first.');return;}
                const chosen=new Set(this.selectedStudentIds.map(key)),selected=this.studentOptions.filter(x=>this.studentScope==='all'||chosen.has(key(x.id)));
                if(!selected.length){this.toastHandler('warning',this.studentScope==='all'?'No students found for this class.':'Select at least one student.');return;}
                const startDate=isoDate(this.startDate);if(!startDate){this.toastHandler('warning','Select a start date.');return;}
                const sel={ids:selected.map(x=>x.id),scope:this.studentScope,startDate,classId:this.classId};this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                const current=()=>{const ids=new Set(this.selectedStudentIds.map(key));const now=this.studentOptions.filter(x=>this.studentScope==='all'||ids.has(key(x.id))).map(x=>x.id);return seq===this.requestSeq&&this.reportType==='student'&&sel.classId===this.classId&&sel.scope===this.studentScope&&sel.startDate===isoDate(this.startDate)&&JSON.stringify(sel.ids)===JSON.stringify(now);};
                try{
                    const [header,profile]=await Promise.all([this.get('/SchoolManager/GetReportHeader',{params:{title:'Student Balance Report'}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(!current())return;const err=errorInfo(header)||errorInfo(profile);if(err)throw Error(err);
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignature','ShowSignature'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const responses=[];
                    for(let i=0;i<sel.ids.length;i+=5){const chunk=sel.ids.slice(i,i+5);const batch=await Promise.all(chunk.map(studentId=>this.get('/SchoolManager/StudentBalance',{params:{studentId,startDate:sel.startDate}})));if(!current())return;responses.push(...batch);}
                    const rows=[],skipped=[];
                    for(let i=0;i<responses.length;i++){
                        const raw=responses[i],option=selected[i],err=errorInfo(raw);
                        if(err){const inner=unwrap(raw),code=Number(pick(raw,'code','Code')||pick(inner,'code','Code'));if(code===404){skipped.push(option.name);continue;}throw Error(`Balance for ${option.name}: ${err}`);}
                        let value=unwrap(raw),records=Array.isArray(value)?value:(value&&typeof value==='object'?[value]:[]);
                        if(!records.length){skipped.push(option.name);continue;}
                        if(records.length!==1)throw Error(`Balance for ${option.name}: expected one record but received ${records.length}.`);
                        const r=records[0];if(!r||typeof r!=='object'||Array.isArray(r))throw Error(`Balance for ${option.name}: invalid response.`);
                        const returnedId=text(pick(r,'studentId','StudentId'));
                        if(guid.test(returnedId)&&!same(returnedId,option.id))throw Error(`Balance for ${option.name} returned a different student ID.`);
                        const valueBalance=pick(r,'balance','Balance');
                        if(valueBalance===''||!Number.isFinite(Number(valueBalance))){skipped.push(option.name);continue;}
                        rows.push({rowNumber:rows.length+1,studentId:esc(returnedId||option.identifier),studentName:esc(pick(r,'studentName','StudentName')||option.name),className:esc(pick(r,'className','ClassName')),studentPhone:esc(pick(r,'studentPhone','StudentPhone')),studentContact:esc(pick(r,'studentContact','StudentContact')),balance:esc(money(valueBalance)),startDate:esc(isoDate(pick(r,'startDate','StartDate')))});
                    }
                    if(!rows.length){this.toastHandler('warning','No balance records found for the selected students and date.');return;}
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||'Student Balance Report',CurrentDate:isoDate(new Date()),startDate:sel.startDate,className:this.classOptions.find(x=>same(x.id,sel.classId))?.name||'All classes',rowCount:rows.length};
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows};this.reportPath='/ReportTemplates/school/studentBalance.html';this.reportTitle='Student Balance Report';this.showReport=true;
                    if(skipped.length)this.toastHandler('warning',`No usable balance record for ${skipped.length} student(s): ${skipped.join(', ')}.`);
                }catch(e){if(current()){console.error('Student balance report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the student balance report.');}}
                finally{this.isLoading=false;}
            },
            async getClassBalanceReport(){
                if(this.isLoading)return;
                if(this.filtersLoading||this.classesError){this.toastHandler('warning','Load the class filter first.');return;}
                if(!this.classId||key(this.classId)===emptyGuid||!this.classOptions.some(x=>same(x.id,this.classId))){this.toastHandler('warning','Select a class.');return;}
                const startDate=isoDate(this.startDate);if(!startDate){this.toastHandler('warning','Select a start date.');return;}
                const sel={classId:this.classId,startDate};this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                const current=()=>this.reportType==='class'&&seq===this.requestSeq&&sel.classId===this.classId&&sel.startDate===isoDate(this.startDate);
                try{
                    const [raw,header,profile]=await Promise.all([this.get('/SchoolManager/ClassStudentsBalance',{params:sel}),this.get('/SchoolManager/GetReportHeader',{params:{title:'Class Balance Summary'}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(!current())return;
                    const error=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(error){this.toastHandler('warning',error);return;}
                    const data=list(raw);if(!data.length){this.toastHandler('warning','No class balance records found for the selected class and date.');return;}
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignature','ShowSignature'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||'Class Balance Summary',CurrentDate:isoDate(new Date()),startDate:sel.startDate,className:this.classOptions.find(x=>same(x.id,sel.classId))?.name||'',rowCount:data.length};
                    const rows=data.map((r,i)=>({rowNumber:i+1,studentId:esc(pick(r,'studentId','StudentId')),regNo:esc(pick(r,'regNo','RegNo')),studentName:esc(pick(r,'studentName','StudentName')),className:esc(pick(r,'className','ClassName')),
                        studentPhone:esc(pick(r,'studentPhone','StudentPhone')),studentContact:esc(pick(r,'studentContact','StudentContact')),balance:esc(money(pick(r,'balance','Balance'))),startDate:esc(isoDate(pick(r,'startDate','StartDate')))}));
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows};this.reportPath='/ReportTemplates/school/classBalance.html';this.reportTitle='Class Balance Summary';this.showReport=true;
                }catch(e){if(current()){console.error('Class balance report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the class balance report.');}}
                finally{this.isLoading=false;}
            }
        },
        async mounted(){await this.loadFilters();}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
