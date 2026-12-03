(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const truth=v=>v===true||v===1||key(v)==='true';
    const num=v=>Number.isFinite(Number(v))?Number(v):0;
    const round=v=>Math.round((num(v)+Number.EPSILON)*100)/100;
    const fmt=v=>v===null||v===undefined||v===''?'':String(round(v));
    const list=v=>{if(!v)return [];if(Array.isArray(v))return v;for(const k of ['result','Result','items','Items','data','Data'])if(v[k]!==undefined)return list(v[k]);return [];};
    const object=v=>{if(!v)return {};if(Array.isArray(v))return v[0]||{};for(const k of ['result','Result','data','Data'])if(v[k]!==undefined)return object(v[k]);return v;};
    const array=v=>{if(Array.isArray(v))return v;if(typeof v==='string'){try{const a=JSON.parse(v);return Array.isArray(a)?a:[];}catch(_){}}return [];};
    const id=x=>text(pick(x,'id','Id'));
    const studentCode=x=>text(pick(x,'studentIdentifier','StudentIdentifier'));
    const studentName=x=>[pick(x,'lastName','LastName'),pick(x,'firstName','FirstName'),pick(x,'otherName','OtherName')].map(text).filter(Boolean).join(' ')||text(pick(x,'fullName','FullName','name','Name'));
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^data:|^https?:\/\//i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
    const endpoints={
        classes:'/SchoolManager/GetLevelClasses',
        students:'/SchoolManager/GetStudentBios',
        levels:'/SchoolManager/GetLevels',
        actualLevels:'/jsonDataSample/actualLevels.json',
        years:'/SchoolManager/GetAcademicYears',
        terms:'/jsonDataSample/terms.json',
        yearTerms:'/SchoolManager/GetAcademicYearTerms',
        results:'/SchoolManager/GetResults',
        percentages:'/SchoolManager/GetClassLevelPercentages',
        remarks:'/SchoolManager/GetSubjectRemarks/',
        header:'/SchoolManager/GetReportHeader?title=Cumulative%20Averages',
        profile:'/SchoolManager/GetSchoolProfile'
    };
    const app=Vue.createApp({
        data(){return{classId:'',academicYearId:'',classes:[],students:[],levels:[],actualLevels:[],years:[],terms:[],isLoading:false,showReport:false,reportPath:'/ReportTemplates/school/cumulative-average.html',reportTitle:'Cumulative Averages',reportData:{},viewerColor:'#0645e7'};},
        computed:{
            classOptions(){return this.classes.map(x=>({id:id(x),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);}
        },
        watch:{classId(){this.clearReport();},academicYearId(){this.clearReport();}},
        methods:{
            clearReport(){this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url){return(await axios.get(url)).data;},
            async loadFilters(){try{
                const [classes,students,levels,actual,years,terms]=await Promise.all([this.get(endpoints.classes),this.get(endpoints.students),this.get(endpoints.levels),this.get(`${endpoints.actualLevels}?v=${Date.now()}`),this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`)]);
                this.classes=list(classes);this.students=list(students);this.levels=list(levels);this.actualLevels=list(actual);this.years=list(years);this.terms=list(terms);
            }catch(e){console.error('Cumulative average filters failed:',e);this.toastHandler('error','Unable to load cumulative report filters and levels.');}},
            async getReportData(){
                if(!this.classId||!this.academicYearId){this.toastHandler('warning','Please select Class and Academic Year to generate the report.');return;}
                if(this.isLoading)return;
                const sel={classId:this.classId,yearId:this.academicYearId};this.isLoading=true;this.clearReport();
                try{
                    const keys=['yearTerms','results','percentages','remarks','header','profile'];
                    const values=await Promise.all(keys.map(k=>this.get(endpoints[k])));
                    if(sel.classId!==this.classId||sel.yearId!==this.academicYearId)return;
                    const data=Object.fromEntries(keys.map((k,i)=>[k,k==='header'||k==='profile'?object(values[i]):list(values[i])]));
                    this.buildReport(sel,data);
                }catch(e){console.error('Cumulative report failed:',e);this.toastHandler('error','Unable to load cumulative averages. Check the report endpoints.');}
                finally{this.isLoading=false;}
            },
            buildReport(sel,d){
                const klass=this.classes.find(x=>same(id(x),sel.classId));
                if(!klass){this.toastHandler('warning','Selected class not found.');return;}
                const levelId=pick(klass,'levelId','LevelId');
                const level=this.levels.find(x=>same(id(x),levelId));
                const actualId=pick(level,'actualLevelId','ActualLevelId');
                if(!actualId){this.toastHandler('warning','Unable to determine the actual level for this class. Check class and level configuration.');return;}
                const actual=this.actualLevels.find(x=>same(id(x),actualId));
                const stageName=key(pick(actual,'name','Name'));
                const stage=stageName==='jhs'?'JHS':stageName==='primary'?'Primary':'';
                if(!stage){this.toastHandler('warning','Unable to determine the Primary or JHS stage for this class.');return;}
                const configured=d.yearTerms.filter(x=>same(pick(x,'academicYearId','AcademicYearId'),sel.yearId)&&(!text(pick(x,'actualLevelId','ActualLevelId'))||same(pick(x,'actualLevelId','ActualLevelId'),actualId)));
                configured.sort((a,b)=>{
                    const ao=pick(a,'ordinal','Ordinal'),bo=pick(b,'ordinal','Ordinal');
                    return (ao===''?Infinity:num(ao))-(bo===''?Infinity:num(bo)) || text(pick(a,'startDate','StartDate')).localeCompare(text(pick(b,'startDate','StartDate')));
                });
                const terms=[],seen=new Set();
                for(const record of configured){
                    const termId=text(pick(record,'termId','TermId'));if(!termId||seen.has(key(termId)))continue;seen.add(key(termId));
                    const term=this.terms.find(x=>same(pick(x,'id','Id','termId','TermId','value','Value'),termId));
                    terms.push({id:termId,name:text(pick(term,'name','Name','termName','TermName','text','Text','label','Label'))||text(pick(record,'termName','TermName'))||termId});
                }
                if(!terms.length){this.toastHandler('warning','No academic year terms are configured for this class level and year.');return;}
                const students=this.students.filter(x=>same(pick(x,'classId','ClassId'),sel.classId)).sort((a,b)=>(studentName(a)||studentCode(a)).localeCompare(studentName(b)||studentCode(b)));
                if(!students.length){this.toastHandler('warning','No students found in the selected class.');return;}
                const warnings=new Set(),codeCounts=new Map();
                // Check identifiers globally: duplicate IDs would mix different students' marks.
                this.students.forEach(s=>{const c=key(studentCode(s));if(c)codeCounts.set(c,(codeCounts.get(c)||0)+1);});
                const eligibleCodes=new Set(students.map(studentCode).map(key).filter(c=>c&&codeCounts.get(c)===1));
                if(students.some(s=>!studentCode(s)))warnings.add('Students without an identifier are displayed without results.');
                if(students.some(s=>studentCode(s)&&codeCounts.get(key(studentCode(s)))>1))warnings.add('Students with duplicate identifiers are displayed without results to avoid mixing marks.');
                const year=d.percentages.find(x=>same(pick(x,'academicYearId','AcademicYearId'),sel.yearId));
                const weight=array(pick(year,'details','Details')).find(x=>same(pick(x,'levelId','LevelId'),levelId));
                if(!weight)warnings.add('No class/exam weighting is configured for this class level and year; weighted scores use zero.');
                const classPct=num(pick(weight,'classPercentage','ClassPercentage')),examPct=num(pick(weight,'examPercentage','ExamPercentage'));
                const groups=new Map();
                for(const result of d.results){
                    const type=key(pick(result,'type','Type'));
                    if(!same(pick(result,'classId','ClassId'),sel.classId)||!same(pick(result,'academicYearId','AcademicYearId'),sel.yearId)||!type||type==='midterm'||truth(pick(result,'isCanceled','IsCanceled')))continue;
                    const termId=text(pick(result,'termId','TermId')),subjectId=text(pick(result,'subjectId','SubjectId'));
                    if(!termId||!subjectId){warnings.add('Some results have no term or subject ID and were omitted.');continue;}
                    if(!seen.has(key(termId))){warnings.add('Some results belong to terms not configured for this class level and year and were omitted.');continue;}
                    for(const detail of array(pick(result,'details','Details'))){
                        const student=key(studentCode(detail));if(!eligibleCodes.has(student))continue;
                        const groupKey=JSON.stringify([student,key(termId),key(subjectId)]);
                        let g=groups.get(groupKey);if(!g){g={student,termId,cm:0,co:0,em:0,eo:0};groups.set(groupKey,g);}
                        const marks=num(pick(detail,'marks','Marks')),overall=num(pick(result,'overallMark','OverallMark'));
                        if(type==='exam'){g.em+=marks;g.eo+=overall;}else{g.cm+=marks;g.co+=overall;}
                    }
                }
                const marksByStudent=new Map();
                for(const g of groups.values()){
                    const classScore=g.co>0?g.cm/g.co*classPct:0,examScore=g.eo>0?g.em/g.eo*examPct:0,total=classScore+examScore;
                    const remark=d.remarks.find(r=>same(pick(r,'stage','Stage'),stage)&&total>=num(pick(r,'minMark','MinMark'))&&total<=num(pick(r,'maxMark','MaxMark')));
                    if(!remark)warnings.add('Some subject scores have no matching grade and contribute zero under the terminal report rule.');
                    if(g.co<=0||g.cm===0||g.eo<=0||g.em===0)warnings.add('Some subjects have a missing or zero class/exam component and contribute zero under the terminal report rule.');
                    const subjectTotal=(g.co<=0||g.cm===0||g.eo<=0||g.em===0||!remark)?0:round(total);
                    if(!marksByStudent.has(g.student))marksByStudent.set(g.student,new Map());
                    const perTerm=marksByStudent.get(g.student),termKey=key(g.termId);
                    perTerm.set(termKey,round((perTerm.get(termKey)||0)+subjectTotal));
                }
                const rows=students.map((student,i)=>{
                    const code=studentCode(student),codeKey=key(code),valid=codeKey&&codeCounts.get(codeKey)===1;
                    const perTerm=valid?marksByStudent.get(codeKey):null;
                    const termValues=terms.map(t=>perTerm&&perTerm.has(key(t.id))?perTerm.get(key(t.id)):null);
                    const completed=termValues.filter(x=>x!==null);
                    const total=completed.length?round(completed.reduce((sum,n)=>sum+n,0)):null;
                    return {rowNumber:i+1,studentIdentifier:code,studentName:studentName(student)||'Unknown Student',termValues,total,average:completed.length?round(total/completed.length):null};
                });
                const headings=terms.map(t=>`<th class="num">${esc(t.name)}</th>`).join('');
                const body=rows.map(r=>`<tr><td class="num">${r.rowNumber}</td><td>${esc(r.studentIdentifier)}</td><td>${esc(r.studentName)}</td>${r.termValues.map(x=>`<td class="num">${x===null?'—':esc(fmt(x))}</td>`).join('')}<td class="num total">${r.total===null?'—':esc(fmt(r.total))}</td><td class="num total">${r.average===null?'—':esc(fmt(r.average))}</td></tr>`).join('');
                const table=`<table class="report-table"><thead><tr><th class="num">#</th><th>Student ID</th><th>Student Name</th>${headings}<th class="num">All Terms Total</th><th class="num">Year Average</th></tr></thead><tbody>${body}</tbody></table>`;
                const sig=pick(d.header,'signature','Signature'),showSig=truth(pick(d.profile,'showSignature','ShowSignature'))&&!!sig;
                const h={schoolName:pick(d.header,'schoolName','SchoolName'),phoneNo:pick(d.header,'phoneNo','PhoneNo'),address:pick(d.header,'address','Address'),email:pick(d.header,'email','Email'),companyLogo:image(pick(d.header,'companyLogo','CompanyLogo')),
                    signature:showSig?image(sig):pixel,signatureHeight:showSig?64:0,signatureCaption:showSig?'Authorised Signature':'',signatureLine:showSig?'1px solid #1f1f1f':'none',signatureMargin:showSig?36:0,
                    reportTitle:pick(d.header,'title','Title')||'Cumulative Averages',CurrentDate:today(),className:pick(klass,'className','ClassName','name','Name'),academicYearName:this.yearOptions.find(y=>same(y.id,sel.yearId))?.name||'',classSize:students.length,classPercentage:classPct,examPercentage:examPct,
                    warnings:[...warnings].join('\n'),warningStyle:warnings.size?'':'display:none'};
                // PdfViewer fills raw HTML before parsing. Scalar values are encoded;
                // tableHtml is assembled above from escaped values only.
                this.reportData={...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,esc(v)])),tableHtml:table};
                this.showReport=true;
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
