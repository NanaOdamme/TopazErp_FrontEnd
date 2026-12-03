(() => {
    'use strict';

    const pick = (o, ...keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return ''; };
    const text = v => String(v ?? '').trim();
    const key = v => text(v).toLowerCase();
    const same = (a,b) => !!key(a) && key(a) === key(b);
    const truth = v => v === true || v === 1 || key(v) === 'true';
    const number = v => Number.isFinite(Number(v)) ? Number(v) : 0;
    const format = v => String(Math.round((number(v) + Number.EPSILON) * 100) / 100);
    const list = v => {
        if (!v) return []; if (Array.isArray(v)) return v;
        for (const k of ['result','Result','items','Items','data','Data']) if (v[k] !== undefined) return list(v[k]);
        return [];
    };
    const object = v => {
        if (!v) return {}; if (Array.isArray(v)) return v[0] || {};
        for (const k of ['result','Result','data','Data']) if (v[k] !== undefined) return object(v[k]);
        return v;
    };
    const array = v => {
        if (Array.isArray(v)) return v;
        if (typeof v === 'string') { try { const x=JSON.parse(v); return Array.isArray(x)?x:[]; } catch (_) {} }
        return [];
    };
    const entityId = v => text(pick(v,'id','Id'));
    const studentCode = v => text(pick(v,'studentIdentifier','StudentIdentifier'));
    const studentName = v => [pick(v,'lastName','LastName'),pick(v,'firstName','FirstName'),pick(v,'otherName','OtherName')].map(text).filter(Boolean).join(' ') || text(pick(v,'fullName','FullName','name','Name'));
    // PdfViewer inserts placeholders as HTML. Encode all untrusted values, including braces.
    const escape = v => String(v ?? '').replace(/[&<>"'{}]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[ch]));
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image = v => !v ? pixel : /^data:|^https?:\/\//i.test(text(v)) ? text(v) : `data:image/jpeg;base64,${text(v)}`;
    const today = () => { const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
    const endpoints = {
        students:'/SchoolManager/GetStudentBios', classes:'/SchoolManager/GetLevelClasses', levels:'/SchoolManager/GetLevels',
        actualLevels:'/jsonDataSample/actualLevels.json', years:'/SchoolManager/GetAcademicYears', terms:'/jsonDataSample/terms.json',
        results:'/SchoolManager/GetResults', percentages:'/SchoolManager/GetClassLevelPercentages', subjects:'/SchoolManager/GetSubjects',
        remarks:'/SchoolManager/GetSubjectRemarks/', profile:'/SchoolManager/GetSchoolProfile',
        header:'/SchoolManager/GetReportHeader?title=Student%20Transcript'
    };
    const app=Vue.createApp({
        data(){return {
            classId:'', studentScope:'all', selectedStudentIds:[], studentSearch:'', isLoading:false,
            students:[], classes:[], levels:[], actualLevels:[], years:[], terms:[],
            reportPath:'/ReportTemplates/school/studentTranscripts.html', reportTitle:'Transcript', reportData:{}, showReport:false, viewerColor:'#0645e7'
        };},
        computed:{
            classOptions(){return this.classes.map(x=>({id:entityId(x),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            studentOptions(){return this.students.filter(x=>!this.classId||same(pick(x,'classId','ClassId'),this.classId)).map(x=>({id:entityId(x),name:studentName(x)||studentCode(x)||entityId(x),identifier:studentCode(x)})).filter(x=>x.id).sort((a,b)=>a.name.localeCompare(b.name));},
            filteredStudentOptions(){const q=key(this.studentSearch);return this.studentOptions.filter(x=>!q||key(x.name).includes(q)||key(x.identifier).includes(q));}
        },
        watch:{
            classId(){this.selectedStudentIds=[];this.studentSearch='';this.clearReport();},
            studentScope(){this.clearReport();},selectedStudentIds:{handler(){this.clearReport();},deep:true}
        },
        methods:{
            clearReport(){this.showReport=false;this.reportData={};},
            selectAllStudents(){this.selectedStudentIds=this.studentOptions.map(x=>x.id);},
            clearStudents(){this.selectedStudentIds=[];},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url){return (await axios.get(url)).data;},
            async loadFilters(){
                try{
                    const [students,classes,levels,actual,years,terms]=await Promise.all([
                        this.get(endpoints.students),this.get(endpoints.classes),this.get(endpoints.levels),
                        this.get(`${endpoints.actualLevels}?v=${Date.now()}`),this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`)
                    ]);
                    this.students=list(students);this.classes=list(classes);this.levels=list(levels);this.actualLevels=list(actual);this.years=list(years);this.terms=list(terms);
                }catch(e){console.error('Transcript filters failed:',e);this.toastHandler('error','Unable to load students and transcript lookups.');}
            },
            stageForClass(klass){
                const level=this.levels.find(x=>same(entityId(x),pick(klass,'levelId','LevelId')));
                const actual=this.actualLevels.find(x=>same(entityId(x),pick(level,'actualLevelId','ActualLevelId')));
                const n=key(pick(actual,'name','Name'));return n==='jhs'?'JHS':n==='primary'?'Primary':'';
            },
            async getReportData(){
                if(this.isLoading)return;
                const wanted=new Set(this.selectedStudentIds.map(key));
                const options=this.studentOptions.filter(x=>this.studentScope==='all'||wanted.has(key(x.id)));
                if(!options.length){this.toastHandler('warning',this.studentScope==='all'?'No students found.':'Please select at least one student.');return;}
                const snapshot={classId:this.classId,scope:this.studentScope,ids:options.map(x=>x.id)};
                this.isLoading=true;this.clearReport();
                try{
                    const names=['results','percentages','subjects','remarks','profile','header'];
                    const values=await Promise.all(names.map(n=>this.get(endpoints[n])));
                    const selectedNow=new Set(this.selectedStudentIds.map(key));
                    const current=this.studentOptions.filter(x=>this.studentScope==='all'||selectedNow.has(key(x.id))).map(x=>x.id);
                    if(snapshot.classId!==this.classId||snapshot.scope!==this.studentScope||JSON.stringify(snapshot.ids)!==JSON.stringify(current))return;
                    const data=Object.fromEntries(names.map((n,i)=>[n,n==='profile'||n==='header'?object(values[i]):list(values[i])]));
                    const wantedCodes=new Map(),skipped=[];
                    for(const option of options){
                        const student=this.students.find(x=>same(entityId(x),option.id));const code=key(studentCode(student));
                        if(!student||!code){skipped.push(`${option.name} (missing student identifier)`);continue;}
                        // A duplicate identifier makes the assessment history ambiguous.
                        if(this.students.filter(x=>key(studentCode(x))===code).length!==1){skipped.push(`${option.name} (duplicate student identifier)`);continue;}
                        wantedCodes.set(code,student);
                    }
                    const histories=new Map([...wantedCodes.keys()].map(code=>[code,new Map()]));
                    for(const result of data.results){
                        const type=key(pick(result,'type','Type'));
                        if(!type||type==='midterm'||truth(pick(result,'isCanceled','IsCanceled')))continue;
                        const subjectId=text(pick(result,'subjectId','SubjectId'));
                        if(!subjectId)continue;
                        const yearId=text(pick(result,'academicYearId','AcademicYearId'));
                        const termId=text(pick(result,'termId','TermId'));
                        const classId=text(pick(result,'classId','ClassId'));
                        const yearName=text(pick(result,'academicYearName','AcademicYearName'));
                        const termName=text(pick(result,'termName','TermName'));
                        const className=text(pick(result,'className','ClassName'));
                        const subjectName=text(pick(result,'subjectName','SubjectName'));
                        const groupKey=JSON.stringify([key(yearId)||key(yearName),key(termId)||key(termName),key(classId)||key(className),key(subjectId)]);
                        for(const detail of array(pick(result,'details','Details'))){
                            const code=key(studentCode(detail));if(!histories.has(code))continue;
                            const groups=histories.get(code);
                            let group=groups.get(groupKey);
                            if(!group){group={yearId,yearName,termId,termName,classId,className,subjectId,subjectName,cm:0,co:0,em:0,eo:0};groups.set(groupKey,group);}
                            const marks=number(pick(detail,'marks','Marks')),overall=number(pick(result,'overallMark','OverallMark'));
                            if(type==='exam'){group.em+=marks;group.eo+=overall;}else{group.cm+=marks;group.co+=overall;}
                        }
                    }
                    const reports=[];
                    for(const option of options){
                        const student=this.students.find(x=>same(entityId(x),option.id));const code=key(studentCode(student));
                        if(!wantedCodes.has(code)||wantedCodes.get(code)!==student)continue;
                        const history=histories.get(code);
                        if(!history||!history.size){skipped.push(`${option.name} (no eligible results)`);continue;}
                        reports.push(this.buildStudentReport(student,[...history.values()],data));
                    }
                    if(!reports.length){this.toastHandler('warning',`No transcripts could be generated.${skipped.length?' '+skipped.join('; '):''}`);return;}
                    this.reportData={students:reports};this.showReport=true;
                    if(skipped.length)this.toastHandler('warning',`Skipped ${skipped.length} student(s): ${skipped.join('; ')}`);
                }catch(e){console.error('Transcript loading failed:',e);this.toastHandler('error','Unable to load transcript data. Check the report endpoints.');}
                finally{this.isLoading=false;}
            },
            buildStudentReport(student,groups,d){
                const warnings=new Set();
                const yearLookup=y=>this.years.find(x=>same(entityId(x),y));
                const termLookup=t=>this.terms.find(x=>same(entityId(x)||pick(x,'termId','TermId','value','Value'),t));
                const yearText=y=>text(pick(yearLookup(y),'name','Name','academicYearName','AcademicYearName','yearName','YearName'));
                const termText=t=>text(pick(termLookup(t),'name','Name','termName','TermName','text','Text','label','Label'));
                const prepared=groups.map(g=>{
                    const klass=this.classes.find(x=>same(entityId(x),g.classId));
                    const levelId=pick(klass,'levelId','LevelId');
                    const year=d.percentages.find(x=>same(pick(x,'academicYearId','AcademicYearId'),g.yearId));
                    const weighting=array(pick(year,'details','Details')).find(x=>same(pick(x,'levelId','LevelId'),levelId));
                    const yearName=yearText(g.yearId)||g.yearName||'Unknown academic year';
                    const termName=termText(g.termId)||g.termName||'Unknown term';
                    const className=text(pick(klass,'className','ClassName','name','Name'))||g.className||'Unknown class';
                    if(!weighting)warnings.add(`Missing class/exam weighting: ${className}, ${yearName}. Scores use 0.`);
                    const classPercentage=number(pick(weighting,'classPercentage','ClassPercentage'));
                    const examPercentage=number(pick(weighting,'examPercentage','ExamPercentage'));
                    const wc=g.co>0?g.cm/g.co*classPercentage:0, we=g.eo>0?g.em/g.eo*examPercentage:0, score=wc+we;
                    const stage=this.stageForClass(klass);
                    if(!stage)warnings.add(`Unable to determine stage for ${className}; grades and remarks may be unavailable.`);
                    const remark=d.remarks.find(r=>same(pick(r,'stage','Stage'),stage)&&score>=number(pick(r,'minMark','MinMark'))&&score<=number(pick(r,'maxMark','MaxMark')));
                    const total=(g.co<=0||g.cm===0||g.eo<=0||g.em===0||!remark)?0:score;
                    const subject=d.subjects.find(x=>same(entityId(x),g.subjectId));
                    const yearInfo=yearLookup(g.yearId);
                    const sortDate=text(pick(yearInfo,'startDate','StartDate','beginDate','BeginDate'));
                    const termIndex=this.terms.findIndex(x=>same(entityId(x)||pick(x,'termId','TermId','value','Value'),g.termId));
                    return {yearKey:key(g.yearId)||key(yearName),termKey:key(g.termId)||key(termName),classKey:key(g.classId)||key(className),yearName,termName,className,sortDate,termIndex,
                        subjectName:text(pick(subject,'name','Name','subjectName','SubjectName'))||g.subjectName||g.subjectId,
                        classScore:format(wc),examScore:format(we),total:format(total),grade:text(pick(remark,'gradeNumber','GradeNumber'))||'N/A',remark:text(pick(remark,'remark','Remark'))||'N/A'};
                });
                prepared.sort((a,b)=>{
                    const yearOrder=a.sortDate&&b.sortDate?a.sortDate.localeCompare(b.sortDate):a.yearName.localeCompare(b.yearName,undefined,{numeric:true});
                    return yearOrder || (a.termIndex>=0&&b.termIndex>=0?a.termIndex-b.termIndex:a.termName.localeCompare(b.termName,undefined,{numeric:true})) || a.className.localeCompare(b.className) || a.subjectName.localeCompare(b.subjectName);
                });
                let previous='';const tableRows=[];
                for(const row of prepared){
                    const group=JSON.stringify([row.yearKey,row.termKey,row.classKey]);
                    if(group!==previous){previous=group;tableRows.push(`<tr class="group-row"><td colspan="6">${escape(row.yearName)} &nbsp; | &nbsp; ${escape(row.termName)} &nbsp; | &nbsp; ${escape(row.className)}</td></tr>`);}
                    tableRows.push(`<tr><td>${escape(row.subjectName)}</td><td class="num">${escape(row.classScore)}</td><td class="num">${escape(row.examScore)}</td><td class="num">${escape(row.total)}</td><td class="num">${escape(row.grade)}</td><td>${escape(row.remark)}</td></tr>`);
                }
                const table=`<table class="report-table"><thead><tr><th>Subject</th><th class="num">Class Score</th><th class="num">Exam Score</th><th class="num">Total</th><th class="num">Grade</th><th>Remark</th></tr></thead><tbody>${tableRows.join('')}</tbody></table>`;
                const sig=pick(d.header,'signature','Signature'),visible=truth(pick(d.profile,'showSignature','ShowSignature'))&&!!sig;
                const h={schoolName:pick(d.header,'schoolName','SchoolName'),phoneNo:pick(d.header,'phoneNo','PhoneNo'),address:pick(d.header,'address','Address'),email:pick(d.header,'email','Email'),companyLogo:image(pick(d.header,'companyLogo','CompanyLogo')),
                    signature:visible?image(sig):pixel,signatureHeight:visible?64:0,signatureCaption:visible?'Authorised Signature':'',signatureLine:visible?'1px solid #1f1f1f':'none',signatureMargin:visible?36:0,
                    reportTitle:pick(d.header,'title','Title')||'Transcript',CurrentDate:today(),studentName:studentName(student),studentIdentifier:studentCode(student),houseName:pick(student,'houseName','HouseName'),
                    currentClass:text(pick(this.classes.find(x=>same(entityId(x),pick(student,'classId','ClassId'))),'className','ClassName','name','Name')),
                    warnings:[...warnings].join('\n'),warningStyle:warnings.size?'':'display:none'};
                return {...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,escape(v)])),transcriptTable:table};
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
