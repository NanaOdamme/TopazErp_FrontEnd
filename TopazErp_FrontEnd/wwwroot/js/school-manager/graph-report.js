(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const truth=v=>v===true||v===1||key(v)==='true';
    const number=v=>Number.isFinite(Number(v))?Number(v):0;
    const fmt=v=>v===null||v===undefined||v===''?'':String(Math.round((number(v)+Number.EPSILON)*100)/100);
    const list=v=>{if(!v)return [];if(Array.isArray(v))return v;for(const k of ['result','Result','items','Items','data','Data'])if(v[k]!==undefined)return list(v[k]);return [];};
    const obj=v=>{if(!v)return {};if(Array.isArray(v))return v[0]||{};for(const k of ['result','Result','data','Data'])if(v[k]!==undefined)return obj(v[k]);return v;};
    const array=v=>{if(Array.isArray(v))return v;if(typeof v==='string'){try{const x=JSON.parse(v);return Array.isArray(x)?x:[];}catch(_){}}return [];};
    const id=x=>text(pick(x,'id','Id'));
    const code=x=>text(pick(x,'studentIdentifier','StudentIdentifier'));
    const name=x=>[pick(x,'lastName','LastName'),pick(x,'firstName','FirstName'),pick(x,'otherName','OtherName')].map(text).filter(Boolean).join(' ')||text(pick(x,'fullName','FullName','name','Name'));
    const escape=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^data:|^https?:\/\//i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
    const endpoints={students:'/SchoolManager/GetStudentBios',classes:'/SchoolManager/GetLevelClasses',levels:'/SchoolManager/GetLevels',actualLevels:'/jsonDataSample/actualLevels.json',years:'/SchoolManager/GetAcademicYears',terms:'/jsonDataSample/terms.json',yearTerms:'/SchoolManager/GetAcademicYearTerms',results:'/SchoolManager/GetResults',percentages:'/SchoolManager/GetClassLevelPercentages',remarks:'/SchoolManager/GetSubjectRemarks/',header:'/SchoolManager/GetReportHeader?title=Student%20Results%20by%20Term',profile:'/SchoolManager/GetSchoolProfile'};
    const app=Vue.createApp({
        data(){return{classId:'',academicYearId:'',studentId:'',classes:[],students:[],levels:[],actualLevels:[],years:[],terms:[],isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/graph-report.html',reportTitle:'Student Results by Term',viewerColor:'#0645e7'};},
        computed:{
            classOptions(){return this.classes.map(x=>({id:id(x),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            studentOptions(){return this.students.filter(x=>!this.classId||same(pick(x,'classId','ClassId'),this.classId)).map(x=>({id:id(x),name:name(x)||code(x)||id(x)})).filter(x=>x.id).sort((a,b)=>a.name.localeCompare(b.name));},
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);}
        },
        watch:{classId(){this.studentId='';this.clearReport();},academicYearId(){this.clearReport();},studentId(){this.clearReport();}},
        methods:{
            clearReport(){this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url){return(await axios.get(url)).data;},
            async loadFilters(){try{
                const [students,classes,levels,actual,years,terms]=await Promise.all([this.get(endpoints.students),this.get(endpoints.classes),this.get(endpoints.levels),this.get(`${endpoints.actualLevels}?v=${Date.now()}`),this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`)]);
                this.students=list(students);this.classes=list(classes);this.levels=list(levels);this.actualLevels=list(actual);this.years=list(years);this.terms=list(terms);
            }catch(e){console.error('Graph filters failed:',e);this.toastHandler('error','Unable to load graph report filters and levels.');}},
            classInfo(classId){
                const klass=this.classes.find(x=>same(id(x),classId));
                const level=this.levels.find(x=>same(id(x),pick(klass,'levelId','LevelId')));
                const actualId=pick(level,'actualLevelId','ActualLevelId');
                const actual=this.actualLevels.find(x=>same(id(x),actualId));
                const n=key(pick(actual,'name','Name'));
                return {klass,levelId:pick(klass,'levelId','LevelId'),actualId,stage:n==='jhs'?'JHS':n==='primary'?'Primary':''};
            },
            async getReportData(){
                if(!this.academicYearId||!this.studentId){this.toastHandler('warning','Please select an Academic Year and Student to generate the report.');return;}
                if(this.isLoading)return;
                const selection={classId:this.classId,yearId:this.academicYearId,studentId:this.studentId};
                this.isLoading=true;this.clearReport();
                try{
                    const names=['yearTerms','results','percentages','remarks','header','profile'];
                    const values=await Promise.all(names.map(n=>this.get(endpoints[n])));
                    if(selection.classId!==this.classId||selection.yearId!==this.academicYearId||selection.studentId!==this.studentId)return;
                    const d=Object.fromEntries(names.map((n,i)=>[n,n==='header'||n==='profile'?obj(values[i]):list(values[i])]));
                    this.buildReport(selection,d);
                }catch(e){console.error('Graph report loading failed:',e);this.toastHandler('error','Unable to load results graph data. Check the report endpoints.');}
                finally{this.isLoading=false;}
            },
            buildReport(sel,d){
                const student=this.students.find(x=>same(id(x),sel.studentId));
                if(!student){this.toastHandler('warning','Selected student not found.');return;}
                const identifier=key(code(student));
                if(!identifier){this.toastHandler('warning','Selected student has no student identifier.');return;}
                if(this.students.filter(x=>key(code(x))===identifier).length!==1){this.toastHandler('warning','Student identifier is duplicated; the results cannot be attributed safely.');return;}
                const warnings=new Set();
                const eligible=[];
                for(const result of d.results){
                    const type=key(pick(result,'type','Type'));
                    if(!same(pick(result,'academicYearId','AcademicYearId'),sel.yearId)||!type||type==='midterm'||truth(pick(result,'isCanceled','IsCanceled')))continue;
                    const details=array(pick(result,'details','Details')).filter(x=>key(code(x))===identifier);
                    if(details.length)eligible.push({result,details,type});
                }
                // Determine the actual levels represented by this student's historical
                // results for the year. Never substitute a different level silently.
                const actualIds=new Set();let unresolved=false;
                for(const entry of eligible){const info=this.classInfo(pick(entry.result,'classId','ClassId'));if(info.actualId)actualIds.add(key(info.actualId));else unresolved=true;}
                if(!eligible.length){const info=this.classInfo(pick(student,'classId','ClassId'));if(info.actualId){actualIds.add(key(info.actualId));warnings.add('No eligible results found; terms use the student’s current class level.');}else unresolved=true;}
                if(unresolved){this.toastHandler('warning','Unable to determine the actual level for a class in the selected year. Check class and level configuration.');return;}
                const yearTerms=d.yearTerms.filter(x=>same(pick(x,'academicYearId','AcademicYearId'),sel.yearId));
                if(!yearTerms.length){this.toastHandler('warning','No academic year terms are configured for the selected year.');return;}
                const matches=yearTerms.filter(x=>{const a=pick(x,'actualLevelId','ActualLevelId');return !text(a)||actualIds.has(key(a));});
                if(!matches.length){this.toastHandler('warning','No academic year terms are configured for the student’s level in the selected year.');return;}
                // Sort by supplied ordinal, then start date. A term ID appearing in
                // multiple applicable level schedules is shown once.
                matches.sort((a,b)=>{
                    const ao=pick(a,'ordinal','Ordinal'),bo=pick(b,'ordinal','Ordinal');
                    const an=ao===''?Infinity:number(ao),bn=bo===''?Infinity:number(bo);
                    return an-bn||text(pick(a,'startDate','StartDate')).localeCompare(text(pick(b,'startDate','StartDate')));
                });
                const terms=[],seen=new Set();
                for(const entry of matches){
                    const termId=text(pick(entry,'termId','TermId'));if(!termId)continue;
                    if(seen.has(key(termId)))continue;seen.add(key(termId));
                    const term=this.terms.find(x=>same(pick(x,'id','Id','termId','TermId','value','Value'),termId));
                    const termName=text(pick(term,'name','Name','termName','TermName','text','Text','label','Label'))||text(pick(entry,'termName','TermName'))||termId;
                    terms.push({id:termId,name:termName});
                }
                if(!terms.length){this.toastHandler('warning','Configured academic year terms have no term IDs.');return;}
                const groups=new Map();
                for(const {result,details,type} of eligible){
                    const termId=text(pick(result,'termId','TermId')),classId=text(pick(result,'classId','ClassId')),subjectId=text(pick(result,'subjectId','SubjectId'));
                    if(!termId||!subjectId){warnings.add('Some results have no term or subject ID and were omitted.');continue;}
                    if(!seen.has(key(termId))){warnings.add('Some results have terms not configured for the student’s level in this academic year and were omitted.');continue;}
                    const groupKey=JSON.stringify([key(termId),key(classId),key(subjectId)]);
                    let g=groups.get(groupKey);if(!g){g={termId,classId,subjectId,cm:0,co:0,em:0,eo:0};groups.set(groupKey,g);}
                    for(const detail of details){const mark=number(pick(detail,'marks','Marks')),overall=number(pick(result,'overallMark','OverallMark'));if(type==='exam'){g.em+=mark;g.eo+=overall;}else{g.cm+=mark;g.co+=overall;}}
                }
                const year=d.percentages.find(x=>same(pick(x,'academicYearId','AcademicYearId'),sel.yearId));
                const perTerm=new Map(terms.map(t=>[key(t.id),[]]));
                for(const g of groups.values()){
                    const info=this.classInfo(g.classId);
                    const weight=array(pick(year,'details','Details')).find(x=>same(pick(x,'levelId','LevelId'),info.levelId));
                    const className=text(pick(info.klass,'className','ClassName','name','Name'))||g.classId||'Unknown class';
                    if(!weight)warnings.add(`Missing class/exam weighting for ${className}; weighted scores use zero.`);
                    if(!info.stage)warnings.add(`No Primary or JHS stage found for ${className}; grades may be unavailable.`);
                    const cs=g.co>0?g.cm/g.co*number(pick(weight,'classPercentage','ClassPercentage')):0;
                    const es=g.eo>0?g.em/g.eo*number(pick(weight,'examPercentage','ExamPercentage')):0;
                    const total=cs+es;
                    const remark=d.remarks.find(r=>same(pick(r,'stage','Stage'),info.stage)&&total>=number(pick(r,'minMark','MinMark'))&&total<=number(pick(r,'maxMark','MaxMark')));
                    if(!remark)warnings.add('Some subject scores have no matching stage grade and contribute zero under the terminal report rule.');
                    if(g.co<=0||g.cm===0||g.eo<=0||g.em===0)warnings.add('Some subjects have a missing or zero class/exam component and contribute zero under the terminal report rule.');
                    // Match the terminal report: zero class/exam component or no
                    // matching grade forces the displayed subject total to zero.
                    const score=(g.co<=0||g.cm===0||g.eo<=0||g.em===0||!remark)?0:total;
                    perTerm.get(key(g.termId)).push(score);
                }
                const rows=terms.map(t=>{
                    const scores=perTerm.get(key(t.id));const average=scores.length?scores.reduce((a,b)=>a+b,0)/scores.length:null;
                    return {termName:t.name,subjectCount:scores.length,averageValue:average,average:average===null?'No results':fmt(average)};
                });
                if(groups.size){
                    const multi=new Map();for(const g of groups.values()){const k=JSON.stringify([key(g.termId),key(g.subjectId)]);multi.set(k,(multi.get(k)||0)+1);}
                    if([...multi.values()].some(n=>n>1))warnings.add('A subject appears in multiple classes in the same term; each class/subject result is counted separately.');
                }
                const chart=this.makeChart(rows);
                const header=d.header,sig=pick(header,'signature','Signature'),showSig=truth(pick(d.profile,'showSignature','ShowSignature'))&&!!sig;
                const yearName=this.yearOptions.find(y=>same(y.id,sel.yearId))?.name||'';
                const currentClass=this.classes.find(x=>same(id(x),pick(student,'classId','ClassId')));
                const h={schoolName:pick(header,'schoolName','SchoolName'),phoneNo:pick(header,'phoneNo','PhoneNo'),address:pick(header,'address','Address'),email:pick(header,'email','Email'),companyLogo:image(pick(header,'companyLogo','CompanyLogo')),
                    signature:showSig?image(sig):pixel,signatureHeight:showSig?64:0,signatureCaption:showSig?'Authorised Signature':'',signatureLine:showSig?'1px solid #1f1f1f':'none',signatureMargin:showSig?36:0,
                    reportTitle:pick(header,'title','Title')||'Student Results by Term',CurrentDate:today(),studentName:name(student),studentIdentifier:code(student),academicYearName:yearName,currentClass:pick(currentClass,'className','ClassName','name','Name'),
                    warnings:[...warnings].join('\n'),warningStyle:warnings.size?'':'display:none'};
                // PdfViewer fills the HTML before parsing, so encode every scalar.
                this.reportData={...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,escape(v)])),chartHtml:chart,rows:rows.map(r=>({termName:escape(r.termName),subjectCount:r.subjectCount,average:escape(r.average)}))};
                this.showReport=true;
            },
            makeChart(rows){
                // One bar per configured term. Missing results are shown as N/A,
                // rather than being confused with a real score of zero.
                const values=rows.map(r=>r.averageValue).filter(x=>x!==null&&Number.isFinite(x));
                const max=Math.max(100,Math.ceil(Math.max(0,...values)/10)*10);
                const width=Math.max(640,rows.length*120+90),height=310,left=52,right=20,top=30,bottom=65,plotH=height-top-bottom,plotW=width-left-right;
                const y=v=>top+plotH-(v/max)*plotH;
                let svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="100%" height="${height}" role="img" aria-label="Average subject score by term">`;
                svg+='<rect width="100%" height="100%" fill="white"/>';
                for(let i=0;i<=5;i++){const value=max*i/5,py=y(value);svg+=`<line x1="${left}" y1="${py}" x2="${width-right}" y2="${py}" stroke="#d1d5db"/><text x="${left-8}" y="${py+4}" text-anchor="end" font-size="11" fill="#000">${escape(fmt(value))}</text>`;}
                const cell=plotW/rows.length;
                rows.forEach((r,i)=>{
                    const x=left+cell*(i+0.5),bar=Math.min(54,cell*0.55);
                    if(r.averageValue===null){svg+=`<text x="${x}" y="${top+plotH-8}" text-anchor="middle" font-size="11" fill="#6b7280">N/A</text>`;}
                    else{const h=Math.max(0,Math.min(plotH,(r.averageValue/max)*plotH)),by=top+plotH-h;svg+=`<rect x="${x-bar/2}" y="${by}" width="${bar}" height="${h}" fill="#2563eb"/><text x="${x}" y="${Math.max(12,by-6)}" text-anchor="middle" font-size="11" fill="#000">${escape(fmt(r.averageValue))}</text>`;}
                    const label=r.termName.length>22?r.termName.slice(0,21)+'…':r.termName;
                    svg+=`<text x="${x}" y="${top+plotH+21}" text-anchor="middle" font-size="11" fill="#000">${escape(label)}</text>`;
                });
                return svg+'</svg>';
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
