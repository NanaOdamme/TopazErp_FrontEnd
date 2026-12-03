
// Email page bundle: generated from terminal-report-email.js followed by terminal-results-report.js.
// Rebuild after changing either source; the email page intentionally has its own mount point.
(() => {
    'use strict';
    const key=v=>String(v??'').trim().toLowerCase();
    const pick=(o,...names)=>{for(const n of names)if(o&&o[n]!==undefined&&o[n]!==null)return o[n];return '';};
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(x=>v[x]!=null);if(!k)break;v=v[k];}return v;};
    const error=v=>{if(!v||typeof v!=='object')return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400)return String(pick(v,'message','Message')||'Request failed.');for(const k of ['result','Result','data','Data']){const e=error(v[k]);if(e)return e;}return '';};
    const trueValue=v=>v===true||v===1||key(v)==='true';
    const splitEmails=v=>String(v??'').split(/[,;\s]+/).map(s=>s.trim()).filter(Boolean);
    window.extendTerminalReportEmail = options => {
        const baseData=options.data, baseClear=options.methods.clearReport, generate=options.methods.getReportData;
        options.data=function(){return {...baseData.call(this),emailRecipients:[],emailProfile:{},emailReady:false,emailPreparing:false,emailSending:false,emailGeneration:0};};
        options.methods.clearReport=function(){baseClear.call(this);this.emailReady=false;this.emailRecipients=[];this.emailGeneration++;};
        options.methods.prepareEmails=async function(){
            if(this.emailPreparing||this.emailSending)return;
            this.emailPreparing=true;
            try {
                this.clearReport();
                await generate.call(this);
                if(!this.showReport||!Array.isArray(this.reportData.students)||!this.reportStudentIds.length)return;
                const token=this.emailGeneration, ids=this.reportStudentIds.slice(), reports=this.reportData.students.slice();
                if(ids.length!==reports.length||new Set(ids.map(key)).size!==ids.length)throw Error('Unable to safely match the generated reports to students.');
                const [contactsRaw,settingsRaw]=await Promise.all([this.get('/SchoolManager/GetStContactRelationships'),this.get('/SchoolManager/GetSmEmailSettings')]);
                if(token!==this.emailGeneration)return;
                const e=error(contactsRaw)||error(settingsRaw);if(e)throw Error(e);
                const contacts=unwrap(contactsRaw),settings=unwrap(settingsRaw);
                if(!Array.isArray(contacts)||!settings||typeof settings!=='object'||Array.isArray(settings))throw Error('Unexpected contacts or SMTP settings response.');
                // Fail closed: Newtonsoft JValues serialized by System.Text.Json can become
                // arrays. Never pass malformed settings to PdfEmailSender or treat [] as true.
                const configured=pick(settings,'hasSchoolProfileSmtp','HasSchoolProfileSmtp');
                const email=pick(settings,'primaryEmailAddress','PrimaryEmailAddress');
                const host=pick(settings,'mailHostName','MailHostName');
                const port=pick(settings,'portNumber','PortNumber');
                const ssl=pick(settings,'isSSLEnabled','IsSSLEnabled');
                const sender=pick(settings,'senderName','SenderName');
                if(typeof configured!=='boolean'||typeof email!=='string'||typeof host!=='string'||typeof sender!=='string'||typeof ssl!=='boolean'||!Number.isInteger(port)||port<1||port>65535)
                    throw Error('Invalid SMTP settings response. Check the SchoolManager controller JSON serialization; SMTP fields must be strings, a number and booleans, not arrays.');
                const optionsById=new Map(this.studentOptions.map(s=>[key(s.id),s]));
                const recipients=ids.map((studentId,i)=>{
                    const student=optionsById.get(key(studentId));if(!student)throw Error('A report student is no longer in the selected class.');
                    const seen=new Set(),emails=[];
                    for(const c of contacts){if(key(pick(c,'studentId','StudentId'))!==key(studentId)||!trueValue(pick(c,'isLegalGuardian','IsLegalGuardian')))continue;
                        for(const email of splitEmails(pick(c,'email','Email'))){if(!seen.has(key(email))){seen.add(key(email));emails.push(email);}}
                    }
                    return {guid:studentId,label:student.name+(student.identifier?` (${student.identifier})`:''),emails,selected:emails.length>0,
                        fileName:`Terminal_Report_${student.identifier||studentId}`,data:{students:[reports[i]]}};
                });
                this.emailProfile=settings;this.emailRecipients=recipients;this.emailReady=true;
                const missing=recipients.filter(r=>!r.emails.length).length;if(missing)this.toastHandler('warning',`${missing} student(s) have no legal guardian email and are not selected.`);
                if(!trueValue(pick(settings,'hasSchoolProfileSmtp','HasSchoolProfileSmtp')))this.toastHandler('warning','Configure SMTP in the School Profile before sending.');
            }catch(e){this.emailReady=false;this.emailRecipients=[];this.toastHandler('error',e.response?.data?.message||e.message||'Unable to prepare terminal report emails.');}
            finally{this.emailPreparing=false;}
        };
        options.methods.onEmailSent=function(e){this.toastHandler('success',`Sent report to ${e.emails.join(', ')}`);};
        options.methods.onEmailError=function(e){this.toastHandler('error',`Failed to send report: ${e.error}`);};
        options.methods.onEmailComplete=function(e){this.emailSending=false;this.toastHandler(e.failed?'warning':'success',`Email dispatch: ${e.sent} sent, ${e.failed} failed${e.cancelled?' (cancelled)':''}.`);};
    };
})();


(() => {
    'use strict';

    const pick = (o, ...keys) => {
        for (const key of keys) if (o && o[key] !== undefined && o[key] !== null) return o[key];
        return '';
    };
    const id = value => String(value ?? '').trim().toLowerCase();
    const same = (a, b) => !!id(a) && id(a) === id(b);
    const text = value => String(value ?? '').trim();
    const truth = value => value === true || value === 1 || id(value) === 'true';
    const num = value => Number.isFinite(Number(value)) ? Number(value) : 0;
    const fmt = value => value === null || value === undefined || value === '' ? '' : String(Math.round(num(value) * 100) / 100);
    const list = raw => {
        if (!raw) return [];
        if (Array.isArray(raw)) return raw;
        if (raw.result !== undefined) return list(raw.result);
        if (raw.Result !== undefined) return list(raw.Result);
        if (raw.items !== undefined) return list(raw.items);
        if (raw.Items !== undefined) return list(raw.Items);
        if (raw.data !== undefined) return list(raw.data);
        return [];
    };
    const object = raw => {
        if (!raw) return {};
        if (Array.isArray(raw)) return raw[0] || {};
        if (raw.result !== undefined) return object(raw.result);
        if (raw.Result !== undefined) return object(raw.Result);
        if (raw.data !== undefined) return object(raw.data);
        return raw;
    };
    const array = raw => {
        if (Array.isArray(raw)) return raw;
        if (typeof raw === 'string') { try { const value = JSON.parse(raw); return Array.isArray(value) ? value : []; } catch (_) { return []; } }
        return [];
    };
    const date = value => {
        if (!value) return '';
        const s = text(value);
        if (/^0001-01-01/.test(s)) return '';
        if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
        const match = /\/Date\((-?\d+)/.exec(s);
        const d = new Date(match ? Number(match[1]) : value);
        return isNaN(d.getTime()) ? s : `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    };
    const transparent = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image = value => !value ? transparent : text(value).startsWith('data:') ? text(value) : `data:image/jpeg;base64,${text(value)}`;
    const nameOf = s => [pick(s,'lastName','LastName'), pick(s,'firstName','FirstName'), pick(s,'otherName','OtherName')].map(text).filter(Boolean).join(' ') || text(pick(s,'fullName','FullName','name','Name'));
    const entityId = o => pick(o,'id','Id');
    const studentIdentifier = o => text(pick(o,'studentIdentifier','StudentIdentifier'));
    const score = (s, w) => (s.co > 0 ? s.cm / s.co * w.classPercentage : 0) + (s.eo > 0 ? s.em / s.eo * w.examPercentage : 0);
    // false = dense 1,2,2,3; true = competition 1,2,2,4.
    const rank = (rows, split) => {
        let pos = 0, previous = null;
        return rows.slice().sort((a,b) => b.totalScore-a.totalScore).map((row, i) => {
            if (previous === null || row.totalScore !== previous) pos = split ? i + 1 : pos + 1;
            previous = row.totalScore;
            return { ...row, position: pos };
        });
    };
    const endpoints = {
        classes: '/SchoolManager/GetLevelClasses', levels: '/SchoolManager/GetLevels', actualLevels: '/jsonDataSample/actualLevels.json', students: '/SchoolManager/GetStudentBios',
        years: '/SchoolManager/GetAcademicYears', terms: '/jsonDataSample/terms.json',
        results: '/SchoolManager/GetResults', subjects: '/SchoolManager/GetSubjects',
        assigned: '/SchoolManager/GetAssignedSubjects', percentages: '/SchoolManager/GetClassLevelPercentages',
        subjectRemarks: '/SchoolManager/GetSubjectRemarks/', attendance: '/SchoolManager/GetCumulativeAttendances/',
        teacherClasses: '/SchoolManager/GetRegisteredClasses/', teacherSubjects: '/SchoolManager/GetTeacherSubjects/',
        teachers: '/SchoolManager/GetStaffBios', teacherRemarks: '/SchoolManager/GetRemarksByTeachers/',
        behaviour: '/SchoolManager/GetBehavioralAssessments/', promotions: '/SchoolManager/GetClassPromotions/',
        yearTerms: '/SchoolManager/GetAcademicYearTerms', yearTermDetails: '/SchoolManager/GetAcademicYearTermDetails',
        profile: '/SchoolManager/GetSchoolProfile', header: '/SchoolManager/GetReportHeader?title=Terminal%20Report'
    };
    const options = {
        data() { return {
            reportType: '1', classId: '', academicYearId: '', termId: '', studentScope: 'all', selectedStudentIds: [], studentSearch: '',
            subjectSplitting: false, classSplitting: false, isLoading: false,
            classes: [], levels: [], actualLevels: [], students: [], years: [], terms: [], reportData: {}, reportTitle: 'Terminal Report',
            reportPath: '', viewerColor: '#0645e7', showReport: false, reportStudentIds: []
        }; },
        computed: {
            // Resolve the educational stage through the class's level and actual level.
            stage() {
                const klass = this.classes.find(c => same(entityId(c), this.classId));
                const level = this.levels.find(l => same(entityId(l), pick(klass, 'levelId', 'LevelId')));
                const actual = this.actualLevels.find(a => same(entityId(a), pick(level, 'actualLevelId', 'ActualLevelId')));
                const stageName = id(pick(actual, 'name', 'Name'));
                return stageName === 'jhs' ? 'JHS' : stageName === 'primary' ? 'Primary' : '';
            },
            studentOptions() { return this.students.filter(s => same(pick(s,'classId','ClassId'), this.classId)).map(s => ({id: text(entityId(s)), name: nameOf(s) || studentIdentifier(s), identifier: studentIdentifier(s)})).filter(s => s.id).sort((a,b)=>a.name.localeCompare(b.name)); },
            filteredStudentOptions() { const q = id(this.studentSearch); return this.studentOptions.filter(s => !q || id(s.name).includes(q) || id(s.identifier).includes(q)); },
            classOptions() { return this.classes.map(c => ({id: text(entityId(c)), name: text(pick(c,'className','ClassName','name','Name'))})).filter(c=>c.id && c.name); },
            yearOptions() { return this.years.map(y=>({id:text(pick(y,'id','Id','academicYearId','AcademicYearId')),name:text(pick(y,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id && x.name); },
            termOptions() { return this.terms.map(t=>({id:text(pick(t,'id','Id','termId','TermId','value','Value')),name:text(pick(t,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id && x.name); }
        },
        watch: {
            classId() {
                this.selectedStudentIds = [];
                this.studentSearch = '';
                this.clearReport();
            },
            academicYearId() { this.clearReport(); }, termId() { this.clearReport(); },
            studentScope() { this.clearReport(); }, selectedStudentIds: { handler() { this.clearReport(); }, deep: true }, stage() { this.clearReport(); },
            reportType() { this.clearReport(); }, subjectSplitting() { this.clearReport(); }, classSplitting() { this.clearReport(); }
        },
        methods: {
            clearReport() { this.showReport = false; this.reportData = {}; this.reportStudentIds = []; },
            selectAllStudents() { this.selectedStudentIds = this.studentOptions.map(s => s.id); },
            clearStudents() { this.selectedStudentIds = []; },
            toastHandler(type, message) {
                if (typeof Swal === 'undefined') { console.warn(message); return; }
                Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:5000,timerProgressBar:true});
            },
            async get(url) { return (await axios.get(url)).data; },
            async loadFilters() {
                try {
                    const [classes, students, years, terms, levels, actualLevels] = await Promise.all([
                        this.get(endpoints.classes), this.get(endpoints.students), this.get(endpoints.years),
                        this.get(`${endpoints.terms}?v=${Date.now()}`), this.get(endpoints.levels),
                        this.get(`${endpoints.actualLevels}?v=${Date.now()}`)
                    ]);
                    this.classes = list(classes); this.students = list(students); this.years = list(years); this.terms = list(terms); this.levels = list(levels); this.actualLevels = list(actualLevels);
                } catch (error) { console.error('Filter loading failed', error); this.toastHandler('error','Unable to load the report filters.'); }
            },
            async getReportData() {
                if (!this.classId || !this.academicYearId || !this.termId) {
                    this.toastHandler('warning','Please select Class, Academic Year and Term to generate report.'); return;
                }
                if (!this.stage) { this.toastHandler('warning','Unable to determine the stage for this class. Check its level and actual level configuration.'); return; }
                if (this.isLoading) return;
                const selectedSet = new Set(this.selectedStudentIds.map(id));
                const selected = this.studentOptions.filter(s => this.studentScope === 'all' || selectedSet.has(id(s.id)));
                if (!selected.length) {
                    this.toastHandler('warning',this.studentScope === 'all' ? 'No students found in the selected class.' : 'Please select at least one student.'); return;
                }
                const selection = {classId:this.classId, yearId:this.academicYearId, termId:this.termId, stage:this.stage, type:this.reportType, subjectSplit:this.subjectSplitting, classSplit:this.classSplitting, scope:this.studentScope, ids:selected.map(s=>s.id)};
                this.isLoading = true; this.clearReport();
                try {
                    const keys = ['results','subjects','assigned','percentages','subjectRemarks','attendance','teacherClasses','teacherSubjects','teachers','teacherRemarks','behaviour','promotions','yearTerms','yearTermDetails','profile','header'];
                    const values = await Promise.all(keys.map(k=>this.get(endpoints[k])));
                    const currentSet = new Set(this.selectedStudentIds.map(id));
                    const currentIds = this.studentOptions.filter(s => this.studentScope === 'all' || currentSet.has(id(s.id))).map(s=>s.id);
                    if (selection.classId !== this.classId || selection.yearId !== this.academicYearId || selection.termId !== this.termId || selection.stage !== this.stage || selection.type !== this.reportType || selection.subjectSplit !== this.subjectSplitting || selection.classSplit !== this.classSplitting || selection.scope !== this.studentScope || JSON.stringify(selection.ids) !== JSON.stringify(currentIds)) return;
                    const data = Object.fromEntries(keys.map((k,i)=>[k, k === 'profile' || k === 'header' ? object(values[i]) : list(values[i])]));
                    // Validate shared prerequisites once, before producing any student sections.
                    const scope = x => same(pick(x,'classId','ClassId'),selection.classId) && same(pick(x,'academicYearId','AcademicYearId'),selection.yearId) && same(pick(x,'termId','TermId'),selection.termId);
                    if (!data.assigned.filter(scope).some(x => array(pick(x,'details','Details')).some(d => text(pick(d,'subjectId','SubjectId'))))) {
                        this.toastHandler('warning','No subjects are assigned to this class, academic year and term.'); return;
                    }
                    if (!data.results.some(x => scope(x) && !truth(pick(x,'isCanceled','IsCanceled')) && id(pick(x,'type','Type')) !== 'midterm')) {
                        this.toastHandler('warning','No results found for this class, term, and year.'); return;
                    }
                    const students = [], reportStudentIds = [], skipped = [];
                    for (const option of selected) {
                        const student = this.students.find(x => same(entityId(x),option.id) && same(pick(x,'classId','ClassId'),selection.classId));
                        if (!student || !studentIdentifier(student)) { skipped.push(option.name || option.id); continue; }
                        const report = this.makeReport({...selection, studentId:option.id, warnCommon:students.length === 0}, data);
                        if (report) { students.push(this.toTemplateStudent(report, selection.type)); reportStudentIds.push(option.id); }
                        else skipped.push(option.name || option.id);
                    }
                    if (!students.length) { this.toastHandler('warning','No reports could be generated. Check student identifiers.'); return; }
                    this.reportPath = `/ReportTemplates/school/terminal-${selection.type}.html`;
                    this.reportTitle = selection.type === 'analysis' ? 'Terminal Report with Analysis' : 'Terminal Report';
                    this.reportData = { students }; this.reportStudentIds = reportStudentIds;
                    this.showReport = true;
                    if (skipped.length) this.toastHandler('warning',`Skipped ${skipped.length} student(s) with missing identifiers or report data: ${skipped.join(', ')}.`);
                } catch (error) {
                    console.error('Terminal report loading failed:', error);
                    this.toastHandler('error','Unable to load terminal report data. Check the report endpoints.');
                } finally { this.isLoading = false; }
            },
            // PdfViewer has a single flat loop. Build an escaped table for each student; inserting a whole table
            // avoids HTML parsers moving a placeholder out of a tbody.
            toTemplateStudent(report, type) {
                const escape = value => String(value ?? '').replace(/[&<>"'{}]/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[ch]));
                const columns = type === '2'
                    ? ['subjectName','percentageClassScore','percentageExam','totalScore','positionPerSubject','gradeNumber','classAverage','overallSubjectPosition','subjectTeacher','subjectRemark']
                    : type === '1'
                        ? ['subjectName','percentageClassScore','percentageExam','totalScore','positionPerSubject','subjectRemark']
                        : ['subjectName','percentageClassScore','percentageExam','totalScore','gradeNumber','subjectRemark'];
                const numeric = new Set(['percentageClassScore','percentageExam','totalScore','positionPerSubject','gradeNumber','classAverage','overallSubjectPosition']);
                const labels = {
                    subjectName:'Subject', percentageClassScore:`Class Score (${escape(report.header.classPercentage)}%)`,
                    percentageExam:`Exam Score (${escape(report.header.examPercentage)}%)`, totalScore:'Total',
                    positionPerSubject:'Subject Position', gradeNumber:'Grade', classAverage:'Class Average',
                    overallSubjectPosition:'Overall Subject Position', subjectTeacher:'Subject Teacher', subjectRemark:'Subject Remarks'
                };
                const headings = columns.map(column => `<th${numeric.has(column) ? ' class="num"' : ''}>${labels[column]}</th>`).join('');
                const subjectRows = report.rows.map(row => '<tr>' + columns.map(column => `<td${numeric.has(column) ? ' class="num"' : ''}>${escape(row[column])}</td>`).join('') + '</tr>').join('');
                const totalCells = `<td>Total</td><td class="num">${escape(report.header.totalClassScore)}</td><td class="num">${escape(report.header.totalExamScore)}</td><td class="num">${escape(report.header.totalSubjectScores)}</td><td colspan="${columns.length-4}"></td>`;
                const subjectTable = `<table class="report-table"><thead><tr>${headings}</tr></thead><tbody>${subjectRows}</tbody><tfoot><tr>${totalCells}</tr></tfoot></table>`;
                return {...Object.fromEntries(Object.entries(report.header).map(([k,v])=>[k,escape(v)])), subjectTable};
            },
            // Mirrors GetStudentOverallScoreForTerm, except cancelled assignments are
            // excluded as requested. MidTerm-only subjects still count in the divisor.
            analysisTermAverage(d, student, classId, levelId, yearId, termId) {
                const assignments = d.results.filter(a => same(pick(a,'classId','ClassId'),classId) &&
                    same(pick(a,'academicYearId','AcademicYearId'),yearId) && same(pick(a,'termId','TermId'),termId) &&
                    !truth(pick(a,'isCanceled','IsCanceled','isCancelled','IsCancelled')));
                if (!assignments.length) return null;
                const year = d.percentages.find(y=>same(pick(y,'academicYearId','AcademicYearId'),yearId));
                const level = array(pick(year,'details','Details')).find(x=>same(pick(x,'levelId','LevelId'),levelId));
                const weights = {classPercentage:num(pick(level,'classPercentage','ClassPercentage')),examPercentage:num(pick(level,'examPercentage','ExamPercentage'))};
                const grouped = new Map();
                for (const a of assignments) {
                    const sid = id(pick(a,'subjectId','SubjectId'));
                    if (!grouped.has(sid)) grouped.set(sid, []);
                    grouped.get(sid).push(a);
                }
                const identifier = String(pick(student,'studentIdentifier','StudentIdentifier') ?? '');
                let sum = 0;
                for (const assessments of grouped.values()) {
                    const s = {cm:0,co:0,em:0,eo:0};
                    for (const assessment of assessments) {
                        // The backend takes the first exact identifier match per assessment.
                        const detail = array(pick(assessment,'details','Details')).find(x=>String(pick(x,'studentIdentifier','StudentIdentifier') ?? '')===identifier);
                        if (!detail) continue;
                        const type = String(pick(assessment,'type','Type') ?? '');
                        if (type === 'Exam') { s.em += num(pick(detail,'marks','Marks')); s.eo += num(pick(assessment,'overallMark','OverallMark')); }
                        else if (id(type) !== 'midterm') { s.cm += num(pick(detail,'marks','Marks')); s.co += num(pick(assessment,'overallMark','OverallMark')); }
                    }
                    sum += score(s,weights);
                }
                return grouped.size ? sum/grouped.size : null;
            },
            previousAnalysisAverage(d, student, classId, levelId, yearId, termId) {
                const startTime = x => {
                    const value=pick(x,'startDate','StartDate'); if (!value || /^0001-01-01/.test(text(value))) return NaN;
                    const dotnet=/\/Date\((-?\d+)/.exec(text(value));
                    return dotnet ? Number(dotnet[1]) : new Date(value).getTime();
                };
                // Backend uses the first year/term match and latest earlier StartDate,
                // across years and without filtering by actual level.
                const current=d.yearTerms.find(x=>same(pick(x,'academicYearId','AcademicYearId'),yearId)&&same(pick(x,'termId','TermId'),termId));
                const currentStart=startTime(current); if (!Number.isFinite(currentStart)) return 0;
                const previous=d.yearTerms.filter(x=>Number.isFinite(startTime(x))&&startTime(x)<currentStart).sort((a,b)=>startTime(b)-startTime(a))[0];
                if (!previous) return 0;
                return this.analysisTermAverage(d,student,classId,levelId,pick(previous,'academicYearId','AcademicYearId'),pick(previous,'termId','TermId')) ?? 0;
            },
            makeReport(sel, d) {
                const klass = this.classes.find(c=>same(entityId(c),sel.classId));
                const student = this.students.find(s=>same(entityId(s),sel.studentId) && same(pick(s,'classId','ClassId'),sel.classId));
                if (!student || !klass) { this.toastHandler('warning','Selected student or class not found.'); return; }
                const yearName = this.yearOptions.find(x=>same(x.id,sel.yearId))?.name || '';
                const termName = this.termOptions.find(x=>same(x.id,sel.termId))?.name || '';
                const className = text(pick(klass,'className','ClassName','name','Name'));
                const levelId = pick(klass,'levelId','LevelId');
                const year = d.percentages.find(y=>same(pick(y,'academicYearId','AcademicYearId'),sel.yearId));
                const level = array(pick(year,'details','Details')).find(x=>same(pick(x,'levelId','LevelId'),levelId));
                const weighting = {classPercentage:num(pick(level,'classPercentage','ClassPercentage')),examPercentage:num(pick(level,'examPercentage','ExamPercentage'))};
                if (!level && sel.warnCommon) this.toastHandler('warning','No class/exam weighting is configured for this level and year; scores use 0.');
                const inScope = x => same(pick(x,'classId','ClassId'),sel.classId) && same(pick(x,'academicYearId','AcademicYearId'),sel.yearId) && same(pick(x,'termId','TermId'),sel.termId);
                const assigned = d.assigned.filter(inScope);
                const subjectMap = new Map();
                assigned.forEach(a=>array(pick(a,'details','Details')).forEach(x=>{
                    const sid = text(pick(x,'subjectId','SubjectId')); if (sid) subjectMap.set(id(sid), {id:sid, name:text(pick(x,'subjectName','SubjectName'))});
                }));
                if (!subjectMap.size) { this.toastHandler('warning','No subjects are assigned to this class, academic year and term.'); return; }
                const assessmentRows = d.results.filter(x=>inScope(x) && !truth(pick(x,'isCanceled','IsCanceled')) && id(pick(x,'type','Type')) !== 'midterm');
                if (!assessmentRows.length) { this.toastHandler('warning','No results found for this class, term, and year.'); return; }
                const classmates = this.students.filter(s=>same(pick(s,'classId','ClassId'),sel.classId));
                const members = new Set(classmates.map(s=>id(studentIdentifier(s))).filter(Boolean));
                const subjectScores = new Map();
                assessmentRows.forEach(a=>{
                    const sid = id(pick(a,'subjectId','SubjectId')); if (!sid) return;
                    if (!subjectScores.has(sid)) subjectScores.set(sid,new Map());
                    array(pick(a,'details','Details')).forEach(detail=>{
                        const st = id(studentIdentifier(detail)); if (!st || !members.has(st)) return;
                        const scores = subjectScores.get(sid);
                        const v = scores.get(st) || {cm:0,co:0,em:0,eo:0};
                        if (id(pick(a,'type','Type')) === 'exam') { v.em += num(pick(detail,'marks','Marks')); v.eo += num(pick(a,'overallMark','OverallMark')); }
                        else { v.cm += num(pick(detail,'marks','Marks')); v.co += num(pick(a,'overallMark','OverallMark')); }
                        scores.set(st,v);
                    });
                });
                const target = id(studentIdentifier(student));
                if (!target) { this.toastHandler('warning','Selected student has no student identifier.'); return; }
                const subjectRanks = new Map(), totals = new Map();
                // Selected-class overall position follows the sample: all assessed subjects.
                subjectScores.forEach((_,sid)=>{
                    const scores = subjectScores.get(sid) || new Map();
                    const entries = [...scores.entries()].map(([studentIdentifier,s])=>{
                        const totalScore = score(s,weighting); totals.set(studentIdentifier,(totals.get(studentIdentifier)||0)+totalScore);
                        return {studentIdentifier,totalScore};
                    });
                    subjectRanks.set(sid,rank(entries,sel.subjectSplit));
                });
                const classRanks = rank([...totals.entries()].map(([studentIdentifier,totalScore])=>({studentIdentifier,totalScore})),sel.classSplit);
                const staffName = staffId => {
                    const staff = d.teachers.find(x=>same(entityId(x),staffId));
                    return nameOf(staff) || text(pick(staff,'staffName','StaffName'));
                };
                const teacherClass = d.teacherClasses.find(x=>same(pick(x,'classId','ClassId'),sel.classId));
                const classTeacher = text(pick(teacherClass,'mainTeacherName','MainTeacherName')) || staffName(pick(teacherClass,'mainTeacherId','MainTeacherId'));
                const stageRemarks = d.subjectRemarks.filter(r => id(pick(r,'stage','Stage')) === id(sel.stage));
                const gradeFor = total => stageRemarks.find(r => total >= num(pick(r,'minMark','MinMark')) && total <= num(pick(r,'maxMark','MaxMark')));
                // Use the same stage-specific grade bands as the marks above. A single
                // text value avoids introducing a second data-repeat into PdfViewer.
                const gradeLegend = stageRemarks.slice()
                    .sort((a, b) => num(pick(b,'minMark','MinMark')) - num(pick(a,'minMark','MinMark')))
                    .map(r => `${text(pick(r,'gradeNumber','GradeNumber'))}. ${fmt(pick(r,'minMark','MinMark'))} - ${fmt(pick(r,'maxMark','MaxMark'))} (${text(pick(r,'remark','Remark'))})`)
                    .join('   |   ') || 'No grade bands configured for this stage.';
                const rows = [...subjectMap.entries()].map(([sid,sub])=>{
                    const subject = d.subjects.find(x=>same(entityId(x),sub.id)) || {};
                    const s = subjectScores.get(sid)?.get(target) || {cm:0,co:0,em:0,eo:0};
                    const wc = s.co > 0 ? s.cm/s.co*weighting.classPercentage : 0;
                    const we = s.eo > 0 ? s.em/s.eo*weighting.examPercentage : 0;
                    const total = wc+we; const remark = gradeFor(total);
                    // Preserve the supplied rule: a zero component or no grade sets displayed TotalScore to zero.
                    const finalTotal = (s.co <= 0 || s.cm === 0 || s.eo <= 0 || s.em === 0 || !remark) ? 0 : total;
                    const ranked = subjectRanks.get(sid) || [];
                    const pos = ranked.find(x=>x.studentIdentifier===target)?.position;
                    const ts = d.teacherSubjects.filter(t=>same(pick(t,'subjectId','SubjectId'),sub.id));
                    const exact = ts.filter(t=>same(pick(t,'classId','ClassId'),sel.classId));
                    const teachers = (exact.length ? exact : ts).map(t=>text(pick(t,'staffName','StaffName')) || staffName(pick(t,'staffId','StaffId'))).filter(Boolean);
                    return { subjectId:sub.id, subjectName:text(pick(subject,'name','Name','subjectName','SubjectName')) || sub.name || sub.id,
                        percentageClassScore:fmt(wc), percentageExam:fmt(we), totalScore:fmt(finalTotal), totalValue:finalTotal,
                        gradeNumber:text(pick(remark,'gradeNumber','GradeNumber')) || 'N/A', subjectRemark:text(pick(remark,'remark','Remark')) || 'N/A',
                        positionPerSubject:pos || '', overallSubjectPosition:pos || '', classAverage:ranked.length ? fmt(ranked.reduce((sum,x)=>sum+x.totalScore,0)/ranked.length) : '',
                        subjectTeacher:[...new Set(teachers)].join(', '), subject };
                }).sort((a,b)=>a.subjectName.localeCompare(b.subjectName));
                const subjectFlagsKnown = rows.every(r => (pick(r.subject,'isCore','IsCore') !== '' && pick(r.subject,'isBestSubject','IsBestSubject') !== ''));
                let aggregate = '', rawScore = '';
                if ((sel.type === '4' || sel.type === 'analysis') && sel.stage === 'JHS') {
                    if (!subjectFlagsKnown) {
                        aggregate = 'N/A'; rawScore = 'N/A';
                        if (sel.warnCommon) this.toastHandler('warning','Aggregate unavailable: GetSubjects must include IsCore and IsBestSubject for each subject.');
                    } else {
                        const core = rows.filter(r=>truth(pick(r.subject,'isCore','IsCore')));
                        const electives = rows.filter(r=>truth(pick(r.subject,'isBestSubject','IsBestSubject')) && !truth(pick(r.subject,'isCore','IsCore'))).sort((a,b)=>b.totalValue-a.totalValue).slice(0,2);
                        const used = [...core,...electives];
                        if (core.some(r=>r.totalValue === 0 || parseInt(r.gradeNumber,10) === 9) || used.some(r=>r.totalValue === 0)) { aggregate = '999'; rawScore = '0'; }
                        else { aggregate = fmt(used.reduce((sum,r)=>sum+(r.totalValue>0 && r.subjectRemark!=='N/A' ? (parseInt(r.gradeNumber,10)||0) : 0),0)); rawScore = fmt(used.reduce((sum,r)=>sum+(r.totalValue>0 && r.subjectRemark!=='N/A' ? r.totalValue : 0),0)); }
                    }
                }
                const remarksFor = type => d.behaviour.filter(x=>inScope(x) && id(pick(x,'assessmentType','AssessmentType'))===id(type)).flatMap(x=>array(pick(x,'assessments','Assessments'))).filter(x=>same(pick(x,'studentId','StudentId'),sel.studentId)).map(x=>text(pick(x,'description','Description'))).filter(Boolean).join('\n');
                const teacherRemark = type => d.teacherRemarks.filter(x=>inScope(x) && same(pick(x,'studentId','StudentId'),sel.studentId) && (id(pick(x,'remarkType','RemarkType'))==='exam' || id(pick(x,'teacherType','TeacherType'))===id(type))).map(x=>text(pick(x,'remark','Remark'))).filter(Boolean).join('\n');
                const attendance = d.attendance.filter(x=>inScope(x) && same(pick(x,'studentId','StudentId'),sel.studentId));
                // Distinguish an unrecorded attendance from a recorded zero.
                const attendanceDays = attendance.length ? fmt(attendance.reduce((sum,x)=>sum+num(pick(x,'days','Days')),0)) : '';
                const yt = d.yearTerms.find(x=>same(pick(x,'academicYearId','AcademicYearId'),sel.yearId) && same(pick(x,'termId','TermId'),sel.termId));
                const ytDetail = d.yearTermDetails.find(x=>same(pick(x,'academicYearId','AcademicYearId'),sel.yearId) && same(pick(x,'termId','TermId'),sel.termId)) || d.yearTermDetails.find(x=>same(pick(x,'academicYearTermId','AcademicYearTermId'),entityId(yt)) && same(pick(x,'termId','TermId'),sel.termId));
                const promotion = d.promotions.find(x=>same(pick(x,'fromClassId','FromClassId'),sel.classId));
                const promotedClass = this.classes.find(x=>same(entityId(x),pick(promotion,'toClassId','ToClassId')));
                let analysis = {};
                if (sel.type === 'analysis') {
                    // Highest/lowest are per-student totals of the same displayed
                    // assigned-subject marks, over the entire selected class. Students
                    // with no assessment detail for an assigned subject are excluded.
                    const classTotals = [];
                    for (const member of classmates) {
                        const code=id(studentIdentifier(member));
                        if (!code) continue;
                        const hasDetail=[...subjectMap.keys()].some(sid=>subjectScores.get(sid)?.has(code));
                        if (!hasDetail) continue;
                        let total=0;
                        for (const sid of subjectMap.keys()) {
                            const s=subjectScores.get(sid)?.get(code) || {cm:0,co:0,em:0,eo:0};
                            const value=score(s,weighting);
                            const displayed=(s.co<=0||s.cm===0||s.eo<=0||s.em===0||!gradeFor(value))?0:value;
                            total+=num(fmt(displayed));
                        }
                        classTotals.push(total);
                    }
                    const currentAverage=this.analysisTermAverage(d,student,sel.classId,levelId,sel.yearId,sel.termId);
                    analysis={maximumMarksExpected:fmt(subjectMap.size*100),marksObtained:fmt(rows.reduce((sum,row)=>sum+num(row.totalScore),0)),
                        highestClassMark:classTotals.length?fmt(Math.max(...classTotals)):'N/A',lowestClassMark:classTotals.length?fmt(Math.min(...classTotals)):'N/A',
                        previousTermsAverage:fmt(this.previousAnalysisAverage(d,student,sel.classId,levelId,sel.yearId,sel.termId)),
                        currentTermsAverage:currentAverage===null?'N/A':fmt(currentAverage)};
                }
                const header = d.header; const sig = pick(header,'signature','Signature');
                const showSig = truth(pick(d.profile,'showSignatureOnResults','ShowSignatureOnResults')) && !!sig;
                const h = {
                    schoolName:pick(header,'schoolName','SchoolName'),phoneNo:pick(header,'phoneNo','PhoneNo'),address:pick(header,'address','Address'),email:pick(header,'email','Email'),companyLogo:image(pick(header,'companyLogo','CompanyLogo')),
                    signature:showSig?image(sig):transparent,signatureHeight:showSig?64:0,signatureCaption:showSig?'Authorised Signature':'',signatureLine:showSig?'1px solid #1f1f1f':'none',signatureMargin:showSig?36:0,
                    reportTitle:sel.type === 'analysis' ? 'Terminal Report with Analysis' : (pick(header,'title','Title') || 'Terminal Report'), CurrentDate:date(new Date()), studentName:nameOf(student),studentIdentifier:studentIdentifier(student),houseName:pick(student,'houseName','HouseName'),className,academicYearName:yearName,termName,stage:sel.stage,
                    classSize:classmates.length, classPosition:classRanks.find(x=>x.studentIdentifier===target)?.position || '', classTeacher,
                    termEndDate:date(pick(yt,'endDate','EndDate') || pick(ytDetail,'endDate','EndDate')),termBeginDate:date(pick(promotion,'startDate','StartDate')),
                    promotedClassName:pick(promotion,'toClassName','ToClassName') || pick(promotedClass,'className','ClassName','name','Name'),
                    attendanceDays, schoolDays:pick(d.profile,'schoolDays','SchoolDays'), conduct:remarksFor('Conduct'),interest:remarksFor('Interest'),attitude:remarksFor('Attitude'),
                    classTeacherRemarks:teacherRemark('Class Teacher Remarks'),headmasterRemarks:teacherRemark('Headmaster Remarks'),
                    gradeLegend,
                    // Sum the displayed values in each column, including the sample's
                    // zero-total rule; this keeps the footer consistent with the table.
                    totalClassScore:fmt(rows.reduce((sum, row) => sum + num(row.percentageClassScore), 0)),
                    totalExamScore:fmt(rows.reduce((sum, row) => sum + num(row.percentageExam), 0)),
                    totalSubjectScores:fmt(rows.reduce((sum, row) => sum + num(row.totalScore), 0)),
                    classPercentage:weighting.classPercentage,examPercentage:weighting.examPercentage,aggregate,rawScore,
                    aggregateStyle:(sel.type === '4' || sel.type === 'analysis') && sel.stage === 'JHS' ? '' : 'display:none',
                    ...analysis
                };
                return rows.length ? {header:h, rows} : null;
            }
        },
        async mounted() { await this.loadFilters(); }
    };
    if (typeof window !== 'undefined' && typeof window.extendTerminalReportEmail === 'function') window.extendTerminalReportEmail(options);
    const app = Vue.createApp(options);
    app.use(WSelectPlugin); app.component('PdfViewer',PdfViewer);
    if (typeof window !== 'undefined' && window.extendTerminalReportEmail && typeof PdfEmailSender !== 'undefined') app.component('PdfEmailSender',PdfEmailSender);
    app.mount('#terminal-email-app');
})();
