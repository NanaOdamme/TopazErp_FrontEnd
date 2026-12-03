(() => {
    'use strict';
    const pick = (o,...keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return ''; };
    const text = x => String(x ?? '').trim();
    const key = x => text(x).toLowerCase();
    const same = (a,b) => !!key(a) && key(a) === key(b);
    const isTrue = x => x === true || x === 1 || key(x) === 'true';
    const number = x => Number.isFinite(Number(x)) ? Number(x) : 0;
    const format = x => x === '' || x === null || x === undefined ? '' : String(Math.round((number(x) + Number.EPSILON) * 100) / 100);
    const arr = x => { if (Array.isArray(x)) return x; if (typeof x === 'string') { try { const a = JSON.parse(x); return Array.isArray(a) ? a : []; } catch (_) {} } return []; };
    const list = x => {
        if (!x) return []; if (Array.isArray(x)) return x;
        for (const k of ['result','Result','items','Items','data','Data']) if (x[k] !== undefined) return list(x[k]);
        return [];
    };
    const obj = x => {
        if (!x) return {}; if (Array.isArray(x)) return x[0] || {};
        for (const k of ['result','Result','data','Data']) if (x[k] !== undefined) return obj(x[k]);
        return x;
    };
    const entityId = x => pick(x,'id','Id');
    const studentCode = x => text(pick(x,'studentIdentifier','StudentIdentifier'));
    const studentName = x => [pick(x,'lastName','LastName'),pick(x,'firstName','FirstName'),pick(x,'otherName','OtherName')].map(text).filter(Boolean).join(' ') || text(pick(x,'fullName','FullName','staffName','StaffName','name','Name'));
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image = x => !x ? pixel : /^data:|^https?:\/\//i.test(text(x)) ? text(x) : `data:image/jpeg;base64,${text(x)}`;
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; };
    const rank = (entries, split) => {
        let previous = null, position = 0;
        return entries.slice().sort((a,b)=>b.score-a.score).map((x,i)=>{
            if (previous === null || x.score !== previous) position = split ? i+1 : position+1;
            previous = x.score; return {...x,position};
        });
    };
    const endpoints = {
        classes:'/SchoolManager/GetLevelClasses',levels:'/SchoolManager/GetLevels',actualLevels:'/jsonDataSample/actualLevels.json',
        students:'/SchoolManager/GetStudentBios',years:'/SchoolManager/GetAcademicYears',terms:'/jsonDataSample/terms.json',
        results:'/SchoolManager/GetResults',subjects:'/SchoolManager/GetSubjects',assigned:'/SchoolManager/GetAssignedSubjects',
        subjectRemarks:'/SchoolManager/GetSubjectRemarks/',midtermAssessments:'/SchoolManager/GetMidTermAssessments/',
        teacherClasses:'/SchoolManager/GetTeacherClasses/',teachers:'/SchoolManager/GetStaffBios',
        teacherRemarks:'/SchoolManager/GetRemarksByTeachers/',profile:'/SchoolManager/GetSchoolProfile',
        header:'/SchoolManager/GetReportHeader?title=Midterm%20Report'
    };
    const app = Vue.createApp({
        data() { return {
            reportType:'1',classId:'',academicYearId:'',termId:'',studentScope:'all',selectedStudentIds:[],studentSearch:'',
            subjectSplitting:false,classSplitting:false,isLoading:false,filtersLoaded:false,
            classes:[],levels:[],actualLevels:[],students:[],years:[],terms:[],
            reportPath:'',reportTitle:'Midterm Report',reportData:{},showReport:false,viewerColor:'#0645e7'
        }; },
        computed: {
            stage() {
                const c = this.classes.find(x=>same(entityId(x),this.classId));
                const l = this.levels.find(x=>same(entityId(x),pick(c,'levelId','LevelId')));
                const a = this.actualLevels.find(x=>same(entityId(x),pick(l,'actualLevelId','ActualLevelId')));
                const n = key(pick(a,'name','Name')); return n === 'jhs' ? 'JHS' : n === 'primary' ? 'Primary' : '';
            },
            classOptions() { return this.classes.map(x=>({id:text(entityId(x)),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id && x.name); },
            studentOptions() { return this.students.filter(x=>same(pick(x,'classId','ClassId'),this.classId)).map(x=>({id:text(entityId(x)),name:studentName(x)||studentCode(x)||text(entityId(x)),identifier:studentCode(x)})).filter(x=>x.id).sort((a,b)=>a.name.localeCompare(b.name)); },
            filteredStudentOptions() { const q=key(this.studentSearch); return this.studentOptions.filter(s=>!q||key(s.name).includes(q)||key(s.identifier).includes(q)); },
            yearOptions() { return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id && x.name); },
            termOptions() { return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id && x.name); }
        },
        watch: {
            classId(){ this.selectedStudentIds=[]; this.studentSearch=''; this.clearReport(); },academicYearId(){this.clearReport();},termId(){this.clearReport();},
            studentScope(){this.clearReport();},selectedStudentIds:{handler(){this.clearReport();},deep:true},
            stage(){this.clearReport();},reportType(){this.clearReport();},subjectSplitting(){this.clearReport();},classSplitting(){this.clearReport();}
        },
        methods: {
            clearReport(){ this.showReport=false; this.reportData={}; },
            selectAllStudents(){this.selectedStudentIds=this.studentOptions.map(x=>x.id);},
            clearStudents(){this.selectedStudentIds=[];},
            toastHandler(type,message){ if(typeof Swal==='undefined'){console.warn(message);return;} Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:5000,timerProgressBar:true}); },
            async get(url){return (await axios.get(url)).data;},
            async loadFilters(){
                try {
                    const [classes,levels,actual,students,years,terms]=await Promise.all([
                        this.get(endpoints.classes),this.get(endpoints.levels),this.get(`${endpoints.actualLevels}?v=${Date.now()}`),
                        this.get(endpoints.students),this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`)
                    ]);
                    this.classes=list(classes);this.levels=list(levels);this.actualLevels=list(actual);this.students=list(students);this.years=list(years);this.terms=list(terms);this.filtersLoaded=true;
                } catch(e){console.error('Midterm filter loading failed:',e);this.toastHandler('error','Unable to load midterm report filters and levels.');}
            },
            async getReportData(){
                if(!this.classId || !this.academicYearId || !this.termId){this.toastHandler('warning','Please select Class, Academic Year and Term to generate report.');return;}
                if(!this.stage){this.toastHandler('warning','Unable to determine the stage for this class. Check its level and actual level configuration.');return;}
                if(this.isLoading)return;
                const selectedSet=new Set(this.selectedStudentIds.map(key));
                const selected=this.studentOptions.filter(x=>this.studentScope==='all'||selectedSet.has(key(x.id)));
                if(!selected.length){this.toastHandler('warning',this.studentScope==='all'?'No students found in the selected class.':'Please select at least one student.');return;}
                const s={classId:this.classId,yearId:this.academicYearId,termId:this.termId,stage:this.stage,type:this.reportType,subjectSplit:this.subjectSplitting,classSplit:this.classSplitting,scope:this.studentScope,ids:selected.map(x=>x.id)};
                this.isLoading=true;this.clearReport();
                try{
                    const names=['results','subjects','assigned','subjectRemarks','midtermAssessments','teacherClasses','teachers','teacherRemarks','profile','header'];
                    const values=await Promise.all(names.map(n=>this.get(endpoints[n])));
                    const currentSet=new Set(this.selectedStudentIds.map(key));
                    const currentIds=this.studentOptions.filter(x=>this.studentScope==='all'||currentSet.has(key(x.id))).map(x=>x.id);
                    if(s.classId!==this.classId||s.yearId!==this.academicYearId||s.termId!==this.termId||s.stage!==this.stage||s.type!==this.reportType||s.subjectSplit!==this.subjectSplitting||s.classSplit!==this.classSplitting||s.scope!==this.studentScope||JSON.stringify(s.ids)!==JSON.stringify(currentIds))return;
                    const data=Object.fromEntries(names.map((n,i)=>[n,n==='profile'||n==='header'?obj(values[i]):list(values[i])]));
                    const scope=x=>same(pick(x,'classId','ClassId'),s.classId)&&same(pick(x,'academicYearId','AcademicYearId'),s.yearId)&&same(pick(x,'termId','TermId'),s.termId);
                    if(!data.assigned.filter(scope).some(x=>arr(pick(x,'details','Details')).some(d=>text(pick(d,'subjectId','SubjectId'))))){this.toastHandler('warning','No subjects are assigned to this class, academic year and term.');return;}
                    if(!data.results.some(x=>scope(x)&&!isTrue(pick(x,'isCanceled','IsCanceled'))&&key(pick(x,'type','Type'))==='midterm')){this.toastHandler('warning','No midterm results found for this class, term, and year.');return;}
                    const students=[],skipped=[];
                    for(const option of selected){
                        const student=this.students.find(x=>same(entityId(x),option.id)&&same(pick(x,'classId','ClassId'),s.classId));
                        if(!student||!studentCode(student)){skipped.push(option.name||option.id);continue;}
                        const report=this.makeReport({...s,studentId:option.id},data);
                        if(report)students.push(this.toTemplateStudent(report,s.type));else skipped.push(option.name||option.id);
                    }
                    if(!students.length){this.toastHandler('warning','No reports could be generated. Check student identifiers.');return;}
                    this.reportPath=`/ReportTemplates/school/midterm-${s.type}.html`;
                    this.reportData={students};this.showReport=true;
                    if(skipped.length)this.toastHandler('warning',`Skipped ${skipped.length} student(s) with missing identifiers or report data: ${skipped.join(', ')}.`);
                }catch(e){console.error('Midterm report loading failed:',e);this.toastHandler('error','Unable to load midterm report data. Check the report endpoints.');}
                finally{this.isLoading=false;}
            },
            // PdfViewer only supports flat loops: insert an escaped, complete table
            // into each student section, not a nested data-repeat inside a tbody.
            toTemplateStudent(report,type){
                const escape=value=>String(value??'').replace(/[&<>"'{}]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[ch]));
                const positionColumn=type==='1'?'positionPerSubject':'gradeNumber';
                const columns=['subjectName','midtermScore',positionColumn,'subjectRemark'];
                const numeric=new Set(['midtermScore','positionPerSubject','gradeNumber']);
                const labels={subjectName:'Subject',midtermScore:'Midterm Score (100%)',positionPerSubject:'Subject Position',gradeNumber:'Grade',subjectRemark:'Subject Remarks'};
                const headings=columns.map(c=>`<th${numeric.has(c)?' class="num"':''}>${labels[c]}</th>`).join('');
                const rows=report.rows.map(r=>'<tr>'+columns.map(c=>`<td${numeric.has(c)?' class="num"':''}>${escape(r[c])}</td>`).join('')+'</tr>').join('');
                const subjectTable=`<table class="report-table"><thead><tr>${headings}</tr></thead><tbody>${rows}</tbody><tfoot><tr><td>Total</td><td class="num">${escape(report.header.totalMidtermScore)}</td><td colspan="2"></td></tr></tfoot></table>`;
                return {...Object.fromEntries(Object.entries(report.header).map(([k,v])=>[k,escape(v)])),subjectTable};
            },
            makeReport(sel,d){
                const klass=this.classes.find(c=>same(entityId(c),sel.classId));
                const student=this.students.find(s=>same(entityId(s),sel.studentId)&&same(pick(s,'classId','ClassId'),sel.classId));
                if(!klass||!student){this.toastHandler('warning','Selected student or class not found.');return;}
                const target=key(studentCode(student));
                if(!target){this.toastHandler('warning','Selected student has no student identifier.');return;}
                const scope=x=>same(pick(x,'classId','ClassId'),sel.classId)&&same(pick(x,'academicYearId','AcademicYearId'),sel.yearId)&&same(pick(x,'termId','TermId'),sel.termId);
                const subjects=new Map();
                d.assigned.filter(scope).forEach(a=>arr(pick(a,'details','Details')).forEach(x=>{
                    const sid=text(pick(x,'subjectId','SubjectId'));if(sid)subjects.set(key(sid),{id:sid,name:text(pick(x,'subjectName','SubjectName'))});
                }));
                if(!subjects.size){this.toastHandler('warning','No subjects are assigned to this class, academic year and term.');return;}
                const results=d.results.filter(x=>scope(x)&&!isTrue(pick(x,'isCanceled','IsCanceled'))&&key(pick(x,'type','Type'))==='midterm');
                if(!results.length){this.toastHandler('warning','No midterm results found for this class, term, and year.');return;}
                const classmates=this.students.filter(x=>same(pick(x,'classId','ClassId'),sel.classId));
                const members=new Set(classmates.map(studentCode).map(key).filter(Boolean));
                const marks=new Map();
                results.forEach(a=>{
                    const sid=key(pick(a,'subjectId','SubjectId'));if(!sid)return;
                    if(!marks.has(sid))marks.set(sid,new Map());
                    arr(pick(a,'details','Details')).forEach(det=>{
                        const st=key(studentCode(det));if(!st||!members.has(st))return;
                        const overall=isTrue(pick(a,'isPercentage','IsPercentage'))?100:number(pick(a,'overallMark','OverallMark'));
                        const value=marks.get(sid).get(st)||{obtained:0,overall:0};
                        value.obtained+=number(pick(det,'marks','Marks'));value.overall+=overall;marks.get(sid).set(st,value);
                    });
                });
                const rankings=new Map(),totals=new Map();
                marks.forEach((people,sid)=>{
                    const scores=[...people.entries()].filter(([,m])=>m.overall>0).map(([studentIdentifier,m])=>{
                        const score=m.obtained/m.overall*100;
                        totals.set(studentIdentifier,(totals.get(studentIdentifier)||0)+score);
                        return {studentIdentifier,score};
                    });
                    rankings.set(sid,rank(scores,sel.subjectSplit));
                });
                const classRanks=rank([...totals.entries()].map(([studentIdentifier,score])=>({studentIdentifier,score})),sel.classSplit);
                const gradeBands=d.subjectRemarks.filter(x=>key(pick(x,'stage','Stage'))===key(sel.stage));
                const gradeLegend=gradeBands.slice().sort((a,b)=>number(pick(b,'minMark','MinMark'))-number(pick(a,'minMark','MinMark'))).map(x=>`${text(pick(x,'gradeNumber','GradeNumber'))}. ${format(pick(x,'minMark','MinMark'))} - ${format(pick(x,'maxMark','MaxMark'))} (${text(pick(x,'remark','Remark'))})`).join('   |   ')||'No grade bands configured for this stage.';
                const rows=[...subjects.entries()].map(([sid,subject])=>{
                    const def=d.subjects.find(x=>same(entityId(x),subject.id));
                    const m=marks.get(sid)?.get(target);const score=m && m.overall>0 ? m.obtained/m.overall*100 : null;
                    const grade=score===null?null:gradeBands.find(x=>score>=number(pick(x,'minMark','MinMark'))&&score<=number(pick(x,'maxMark','MaxMark')));
                    return {subjectName:text(pick(def,'name','Name','subjectName','SubjectName'))||subject.name||subject.id,
                        midtermScore:score===null?'':format(score),positionPerSubject:rankings.get(sid)?.find(x=>x.studentIdentifier===target)?.position||'',
                        gradeNumber:score===null?'':text(pick(grade,'gradeNumber','GradeNumber'))||'N/A',subjectRemark:score===null?'':text(pick(grade,'remark','Remark'))||'N/A'};
                }).sort((a,b)=>a.subjectName.localeCompare(b.subjectName));
                const teacher=d.teacherClasses.find(x=>same(pick(x,'classId','ClassId'),sel.classId));
                const staff=d.teachers.find(x=>same(entityId(x),pick(teacher,'mainTeacherId','MainTeacherId')));
                const classTeacher=text(pick(teacher,'mainTeacherName','MainTeacherName'))||studentName(staff);
                // The returned student's headers/options are the recorded assessment data;
                // no fixed Conduct/Interest/Attitude list is assumed.
                const assessmentLines=[];
                d.midtermAssessments.filter(scope).forEach(record=>arr(pick(record,'assessment','Assessment')).filter(a=>same(pick(a,'studentId','StudentId'),sel.studentId)).forEach(a=>{
                    arr(pick(a,'headers','Headers')).forEach(h=>{
                        const label=text(pick(h,'name','Name'));
                        const options=arr(pick(h,'options','Options')).map(o=>text(typeof o==='string'?o:pick(o,'option','Option'))).filter(Boolean);
                        if(label||options.length)assessmentLines.push(`${label || 'Assessment'}: ${options.join(', ')}`);
                    });
                }));
                // RemarkType identifies the midterm; TeacherType distinguishes the role.
                const teacherRecords=d.teacherRemarks.filter(x=>scope(x)&&same(pick(x,'studentId','StudentId'),sel.studentId)&&key(pick(x,'remarkType','RemarkType'))==='midterm');
                const role=x=>key(pick(x,'teacherType','TeacherType')).replace(/[^a-z]/g,'');
                const roleName=x=>{const r=role(x);return r.includes('class')?'class':r.includes('headmaster')||r.includes('headteacher')?'head':'other';};
                const remarksFor=group=>teacherRecords.filter(x=>roleName(x)===group).map(x=>text(pick(x,'remark','Remark'))).filter(Boolean).join('\n');
                const sig=pick(d.header,'signature','Signature');const visible=isTrue(pick(d.profile,'showSignature','ShowSignature'))&&!!sig;
                const h={schoolName:pick(d.header,'schoolName','SchoolName'),phoneNo:pick(d.header,'phoneNo','PhoneNo'),address:pick(d.header,'address','Address'),email:pick(d.header,'email','Email'),companyLogo:image(pick(d.header,'companyLogo','CompanyLogo')),
                    signature:visible?image(sig):pixel,signatureHeight:visible?64:0,signatureCaption:visible?'Authorised Signature':'',signatureLine:visible?'1px solid #1f1f1f':'none',signatureMargin:visible?36:0,
                    reportTitle:pick(d.header,'title','Title')||'Midterm Report',CurrentDate:today(),studentName:studentName(student),studentIdentifier:studentCode(student),houseName:pick(student,'houseName','HouseName'),className:pick(klass,'className','ClassName','name','Name'),
                    academicYearName:this.yearOptions.find(x=>same(x.id,sel.yearId))?.name||'',termName:this.termOptions.find(x=>same(x.id,sel.termId))?.name||'',classTeacher,classSize:classmates.length,
                    classPosition:classRanks.find(x=>x.studentIdentifier===target)?.position||'',gradeLegend,midtermAssessments:assessmentLines.join('\n')||'--',
                    classTeacherRemarks:remarksFor('class'),headmasterRemarks:remarksFor('head'),otherTeacherRemarks:remarksFor('other'),otherTeacherRemarksStyle:remarksFor('other')?'':'display:none',
                    totalMidtermScore:format(rows.reduce((sum,row)=>sum+number(row.midtermScore),0))};
                return rows.length ? {header:h,rows} : null;
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
