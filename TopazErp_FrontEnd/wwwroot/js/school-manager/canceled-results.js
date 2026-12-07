(() => {
    'use strict';

    const pick = (o,...keys) => { for (const k of keys) if (o && o[k] !== undefined && o[k] !== null) return o[k]; return ''; };
    const text = v => String(v ?? '').trim();
    const key = v => text(v).toLowerCase();
    const same = (a,b) => !!key(a) && key(a) === key(b);
    const truth = v => v === true || v === 1 || key(v) === 'true';
    const id = x => text(pick(x,'id','Id'));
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
    // PdfViewer inserts data as HTML, so encode both header and row text.
    const escape = v => String(v ?? '').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const pixel = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image = v => !v ? pixel : /^data:|^https?:\/\//i.test(text(v)) ? text(v) : `data:image/jpeg;base64,${text(v)}`;
    const displayDate = v => {
        if (!v) return '';
        const s=text(v); if (/^0001-01-01/.test(s)) return '';
        const iso=/^(\d{4})-(\d{2})-(\d{2})/.exec(s);
        if (iso) return `${iso[3]}-${iso[2]}-${iso[1]}`;
        const ms=/\/Date\((-?\d+)/.exec(s);
        if (ms) { const d=new Date(Number(ms[1])); if (!isNaN(d.getTime())) return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`; }
        return s;
    };
    const today = () => { const d=new Date(); return `${String(d.getDate()).padStart(2,'0')}-${String(d.getMonth()+1).padStart(2,'0')}-${d.getFullYear()}`; };
    const endpoints = {
        years:'/SchoolManager/GetAcademicYears',terms:'/jsonDataSample/terms.json',classes:'/SchoolManager/GetLevelClasses',subjects:'/SchoolManager/GetSubjects',
        canceled:'/SchoolManager/GetCanceledAssignments',header:'/SchoolManager/GetReportHeader',profile:'/SchoolManager/GetSchoolProfile'
    };
    const app = Vue.createApp({
        data() { return {
            academicYearId:'',termId:'',classId:'',years:[],terms:[],classes:[],subjects:[],isLoading:false,showReport:false,
            reportPath:'/ReportTemplates/school/canceledResults.html',reportTitle:'Canceled Results',reportData:{},viewerColor:'#0645e7'
        }; },
        computed: {
            yearOptions() { return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName','title','Title'))})).filter(x=>x.id&&x.name); },
            termOptions() { return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id&&x.name); },
            classOptions() { return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name)); }
        },
        watch: { academicYearId(){this.clearReport();},termId(){this.clearReport();},classId(){this.clearReport();} },
        methods: {
            clearReport() { this.showReport=false;this.reportData={}; },
            toastHandler(type,message) { if(typeof Swal==='undefined'){console.warn(message);return;} Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:5000,timerProgressBar:true}); },
            async get(url,config) { return (await axios.get(url,config)).data; },
            async loadFilters() {
                try {
                    const [years,terms,classes,subjects]=await Promise.all([
                        this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`),this.get(endpoints.classes),this.get(endpoints.subjects)
                    ]);
                    this.years=list(years);this.terms=list(terms);this.classes=list(classes);this.subjects=list(subjects);
                } catch(e) { console.error('Canceled results filters failed:',e);this.toastHandler('error','Unable to load canceled results filters and subjects.'); }
            },
            async getReportData() {
                if(!this.academicYearId||!this.termId){this.toastHandler('warning','Please select Academic Year and Term to generate the report.');return;}
                if(this.isLoading)return;
                const sel={yearId:this.academicYearId,termId:this.termId,classId:this.classId};
                this.isLoading=true;this.clearReport();
                try {
                    const [raw,headerRaw,profileRaw]=await Promise.all([
                        this.get(endpoints.canceled,{params:{academicYearId:sel.yearId,termId:sel.termId}}),
                        this.get(endpoints.header,{params:{title:this.reportTitle}}),this.get(endpoints.profile)
                    ]);
                    if(sel.yearId!==this.academicYearId||sel.termId!==this.termId||sel.classId!==this.classId)return;
                    this.buildReport(sel,list(raw),object(headerRaw),object(profileRaw));
                } catch(e) { console.error('Canceled results report failed:',e);this.toastHandler('error','Unable to load canceled results. Check the report endpoint.'); }
                finally { this.isLoading=false; }
            },
            buildReport(sel,results,header,profile) {
                // The endpoint provides canceled records scoped by year and term.
                // A class filter, if chosen, is applied locally.
                const rows=results.filter(x=>(!text(pick(x,'academicYearId','AcademicYearId'))||same(pick(x,'academicYearId','AcademicYearId'),sel.yearId))&&(!text(pick(x,'termId','TermId'))||same(pick(x,'termId','TermId'),sel.termId))&&(!sel.classId||same(pick(x,'classId','ClassId'),sel.classId)))
                    .map(x=>{
                        const classId=pick(x,'classId','ClassId'),subjectId=pick(x,'subjectId','SubjectId');
                        const klass=this.classOptions.find(c=>same(c.id,classId));
                        const subject=this.subjects.find(s=>same(id(s),subjectId));
                        return {
                            className:text(pick(x,'className','ClassName'))||klass?.name||text(classId),
                            subjectName:text(pick(subject,'name','Name','subjectName','SubjectName'))||text(pick(x,'subjectName','SubjectName'))||text(subjectId),
                            type:text(pick(x,'type','Type')),assignmentNumber:text(pick(x,'assignmentNumber','AssignmentNumber')),
                            assignedDate:displayDate(pick(x,'assignedDate','AssignedDate')),overallMark:text(pick(x,'overallMark','OverallMark')),
                            canceledDate:displayDate(pick(x,'canceledDate','CanceledDate')),canceledBy:text(pick(x,'canceledBy','CanceledBy')),
                            dateSort:text(pick(x,'canceledDate','CanceledDate'))
                        };
                    }).sort((a,b)=>b.dateSort.localeCompare(a.dateSort)||a.className.localeCompare(b.className)||a.subjectName.localeCompare(b.subjectName));
                if(!rows.length){this.toastHandler('warning','No canceled results found for the selected criteria.');return;}
                const sig=pick(header,'signature','Signature'),visible=truth(pick(profile,'showSignature','ShowSignature'))&&!!sig;
                const h={schoolName:pick(header,'schoolName','SchoolName'),phoneNo:pick(header,'phoneNo','PhoneNo'),address:pick(header,'address','Address'),email:pick(header,'email','Email'),companyLogo:image(pick(header,'companyLogo','CompanyLogo')),
                    signature:visible?image(sig):pixel,signatureHeight:visible?64:0,signatureCaption:visible?'Authorised Signature':'',signatureLine:visible?'1px solid #1f1f1f':'none',signatureMargin:visible?36:0,
                    reportTitle:pick(header,'title','Title')||this.reportTitle,CurrentDate:today(),academicYearName:this.yearOptions.find(x=>same(x.id,sel.yearId))?.name||'',termName:this.termOptions.find(x=>same(x.id,sel.termId))?.name||'',
                    className:sel.classId?(this.classOptions.find(x=>same(x.id,sel.classId))?.name||sel.classId):'All Classes',rowCount:rows.length};
                this.reportData={...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,escape(v)])),rows:rows.map((r,i)=>({
                        rowNumber:i+1,className:escape(r.className),subjectName:escape(r.subjectName),type:escape(r.type),assignmentNumber:escape(r.assignmentNumber),
                        assignedDate:escape(r.assignedDate),overallMark:escape(r.overallMark),canceledDate:escape(r.canceledDate),canceledBy:escape(r.canceledBy)
                    }))};
                this.showReport=true;
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
