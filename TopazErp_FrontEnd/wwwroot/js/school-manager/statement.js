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
    const app=Vue.createApp({
        data(){return{classId:'',studentScope:'all',selectedStudentIds:[],studentSearch:'',startDate:isoDate(new Date()),endDate:isoDate(new Date()),classes:[],students:[],filtersLoading:false,filtersError:'',isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/statement.html',reportTitle:'Student Statement',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            studentOptions(){const seen=new Set();return this.students.filter(x=>!this.classId||same(pick(x,'classId','ClassId'),this.classId)).map(x=>({id:studentId(x),name:studentName(x)||'Student',identifier:studentCode(x)})).filter(x=>{const k=key(x.id);if(!k||k===emptyGuid||seen.has(k))return false;seen.add(k);return true;}).sort((a,b)=>a.name.localeCompare(b.name)||a.identifier.localeCompare(b.identifier));},
            filteredStudentOptions(){const q=key(this.studentSearch);return this.studentOptions.filter(s=>!q||key(s.name).includes(q)||key(s.identifier).includes(q));}

        },
        watch:{classId(){this.selectedStudentIds=[];this.studentSearch='';this.clearReport();},studentScope(){this.clearReport();},selectedStudentIds:{handler(){this.clearReport();},deep:true},startDate(){this.clearReport();},endDate(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            selectVisibleStudents(){const ids=new Set(this.selectedStudentIds.map(key));for(const s of this.filteredStudentOptions)ids.add(key(s.id));this.selectedStudentIds=this.studentOptions.filter(s=>ids.has(key(s.id))).map(s=>s.id);this.clearReport();},
            clearStudents(){this.selectedStudentIds=[];this.clearReport();},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){if(this.filtersLoading)return;this.filtersLoading=true;this.filtersError='';try{const [students,classes]=await Promise.all([this.get('/SchoolManager/GetStudentBios'),this.get('/SchoolManager/GetLevelClasses')]);const e=errorInfo(students)||errorInfo(classes);if(e)throw Error(e);this.students=list(students);this.classes=list(classes);}catch(e){console.error('Student statement filters failed:',e);this.filtersError='Unable to load students and classes.';this.toastHandler('error',this.filtersError);}finally{this.filtersLoading=false;}},
            async getReportData(){
                if(this.isLoading)return;
                if(this.filtersLoading||this.filtersError){this.toastHandler('warning','Load the student filters first.');return;}
                const chosen=new Set(this.selectedStudentIds.map(key));
                const selected=this.studentOptions.filter(x=>this.studentScope==='all'||chosen.has(key(x.id)));
                if(!selected.length){this.toastHandler('warning',this.studentScope==='all'?'No students found for this class.':'Select at least one student.');return;}
                const startDate=isoDate(this.startDate),endDate=isoDate(this.endDate);if(!startDate||!endDate){this.toastHandler('warning','Select start and end dates.');return;}
                if(startDate>endDate){this.toastHandler('warning','Start Date cannot be after End Date.');return;}
                const sel={ids:selected.map(x=>x.id),scope:this.studentScope,startDate,endDate,classId:this.classId};this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                const current=()=>{
                    const ids=new Set(this.selectedStudentIds.map(key));
                    const now=this.studentOptions.filter(x=>this.studentScope==='all'||ids.has(key(x.id))).map(x=>x.id);
                    return seq===this.requestSeq&&sel.classId===this.classId&&sel.scope===this.studentScope&&sel.startDate===isoDate(this.startDate)&&sel.endDate===isoDate(this.endDate)&&JSON.stringify(sel.ids)===JSON.stringify(now);
                };
                try{
                    const [header,profile]=await Promise.all([this.get('/SchoolManager/GetReportHeader',{params:{title:this.reportTitle}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(!current())return;
                    const error=errorInfo(header)||errorInfo(profile);if(error)throw Error(error);
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignatureOnStatement','ShowSignatureOnStatement'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const shared={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||this.reportTitle,CurrentDate:isoDate(new Date()),startDate:sel.startDate,endDate:sel.endDate};
                    // Fetch in bounded groups and retain selection order. Each result is
                    // checked against the requested ID before any report is displayed.
                    const results=[];
                    for(let i=0;i<sel.ids.length;i+=5){
                        const chunk=sel.ids.slice(i,i+5);
                        const batch=await Promise.all(chunk.map(studentId=>this.get('/SchoolManager/StudentStatement',{params:{studentId,startDate:sel.startDate,endDate:sel.endDate}})));
                        if(!current())return;results.push(...batch);
                    }
                    const reports=[],skipped=[];
                    for(let i=0;i<results.length;i++){
                        const raw=results[i],option=selected[i],sid=sel.ids[i],err=errorInfo(raw);
                        if(err){
                            // Application-level 404 is an explicit no-record result.
                            const inner=unwrap(raw),code=Number(pick(raw,'code','Code')||pick(inner,'code','Code'));
                            if(code===404){skipped.push(option.name);continue;}
                            throw Error(`Statement for ${option.name}: ${err}`);
                        }
                        const data=list(raw);if(!data.length){skipped.push(option.name);continue;}
                        if(data.some(r=>text(pick(r,'studentId','StudentId'))&&!same(pick(r,'studentId','StudentId'),sid)))throw Error(`The statement for ${option.name} returned records for a different student.`);
                        const first=data[0],student=this.students.find(s=>same(studentId(s),sid));
                        const base={...shared,studentName:pick(first,'studentName','StudentName')||studentName(student),regNo:pick(first,'regNo','RegNo')||studentCode(student),className:pick(first,'className','ClassName'),studentAddress:pick(first,'address','Address'),cityName:pick(first,'cityName','CityName')};
                        const rows=data.map(r=>({type:esc(pick(r,'type','Type')),date:esc(isoDate(pick(r,'date','Date'))||text(pick(r,'date','Date'))),description:esc(pick(r,'description','Description')),amount:esc(money(pick(r,'amount','Amount'))),payment:esc(money(pick(r,'payment','Payment'))),balance:esc(money(pick(r,'balance','Balance')))}));
                        const body=rows.map(r=>`<tr><td class="date">${r.date}</td><td>${r.description}</td><td class="num">${r.amount}</td><td class="num">${r.payment}</td><td class="num">${r.balance}</td></tr>`).join('');
                        const statementTable=`<table class="report-table"><thead><tr><th class="date">Date</th><th>Description</th><th class="num">Amount</th><th class="num">Payment</th><th class="num">Balance</th></tr></thead><tbody>${body}</tbody></table>`;
                        reports.push({...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),statementTable});
                    }
                    if(!reports.length){this.toastHandler('warning','No statement records found for the selected students and date range.');return;}
                    this.reportData={students:reports};this.showReport=true;
                    if(skipped.length)this.toastHandler('warning',`No statement records for ${skipped.length} student(s): ${skipped.join(', ')}.`);
                }catch(e){if(current()){console.error('Student statement report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the student statements.');}}
                finally{this.isLoading=false;}
            }

        },
        async mounted(){await this.loadFilters();}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
