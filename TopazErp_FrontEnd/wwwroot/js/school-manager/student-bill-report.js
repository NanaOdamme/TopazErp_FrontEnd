(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const has=(o,...keys)=>keys.some(k=>o&&o[k]!==undefined&&o[k]!==null);
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const hasId=v=>!!text(v)&&key(v)!=='00000000-0000-0000-0000-000000000000';
    const bool=v=>v===true||v===1||['true','1','yes'].includes(key(v));
    const list=v=>{if(!v)return [];if(Array.isArray(v))return v;for(const k of ['result','Result','items','Items','data','Data'])if(v[k]!==undefined)return list(v[k]);return typeof v==='object'?(Object.values(v).find(Array.isArray)||[]):[];};
    const object=v=>{if(!v)return {};if(Array.isArray(v))return v[0]||{};for(const k of ['result','Result','data','Data'])if(v[k]!==undefined)return object(v[k]);return v;};
    const nested=v=>{if(Array.isArray(v))return v;if(typeof v==='string'){try{const a=JSON.parse(v);return Array.isArray(a)?a:[];}catch(_){}}return [];};
    const apiError=v=>{if(!v||Array.isArray(v)||typeof v!=='object')return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!==undefined){const e=apiError(v[k]);if(e)return e;}return '';};
    const id=x=>text(pick(x,'id','Id'));
    const studentId=x=>text(pick(x,'studentId','StudentId'));
    const studentCode=x=>text(pick(x,'studentIdentifier','StudentIdentifier','identifier','Identifier','admissionNumber','AdmissionNumber'));
    const name=x=>[pick(x,'lastName','LastName'),pick(x,'firstName','FirstName'),pick(x,'otherName','OtherName')].map(text).filter(Boolean).join(' ')||text(pick(x,'fullName','FullName','name','Name'));
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^data:|^https?:\/\//i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const isNumber=v=>v!==''&&v!==null&&v!==undefined&&Number.isFinite(Number(v));
    const cents=v=>Math.round(Number(v)*100);
    const money=c=>(c/100).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
    const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
    const endpoints={classes:'/SchoolManager/GetLevelClasses/',students:'/SchoolManager/GetStudentBios/',years:'/SchoolManager/GetAcademicYears/',terms:'/jsonDataSample/terms.json',bills:'/SchoolManager/GetBills/',studentBills:'/SchoolManager/GetStudentBills/',standard:'/SchoolManager/GetFeesDescriptions/',supplementary:'/SchoolManager/GetSupplementaryItems/',boarding:'/SchoolManager/GetBoardingItems/',footers:'/SchoolManager/GetBillFooters/',currencies:'/SharedResource/GetCurrencies/',profile:'/SchoolManager/GetSchoolProfile/',header:'/SchoolManager/GetReportHeader'};
    const app=Vue.createApp({
        data(){return{reportType:'summary',classId:'',academicYearId:'',termId:'',studentScope:'all',selectedStudentIds:[],studentSearch:'',classes:[],students:[],years:[],terms:[],isLoading:false,showReport:false,reportData:{},reportPath:'',reportTitle:'Student Bills',viewerColor:'#0645e7'};},
        computed:{
            classOptions(){return this.classes.map(x=>({id:id(x),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));},
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);},
            termOptions(){return this.terms.map(x=>({id:text(pick(x,'id','Id','termId','TermId','value','Value')),name:text(pick(x,'name','Name','termName','TermName','text','Text','label','Label'))})).filter(x=>x.id&&x.name);},
            studentOptions(){return this.students.filter(x=>same(pick(x,'classId','ClassId'),this.classId)).map(x=>({id:id(x),name:name(x)||studentCode(x)||id(x),identifier:studentCode(x)})).filter(x=>x.id).sort((a,b)=>a.name.localeCompare(b.name));},
            filteredStudentOptions(){const q=key(this.studentSearch);return this.studentOptions.filter(x=>!q||key(x.name).includes(q)||key(x.identifier).includes(q));}
        },
        watch:{classId(){this.selectedStudentIds=[];this.studentSearch='';this.clearReport();},academicYearId(){this.clearReport();},termId(){this.clearReport();},studentScope(){this.clearReport();},selectedStudentIds:{handler(){this.clearReport();},deep:true},reportType(){this.clearReport();}},
        methods:{
            clearReport(){this.showReport=false;this.reportData={};},selectAllStudents(){this.selectedStudentIds=this.studentOptions.map(x=>x.id);},clearStudents(){this.selectedStudentIds=[];},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6500,timerProgressBar:true});},
            async get(url,config){const raw=(await axios.get(url,config)).data;const error=apiError(raw);if(error)throw new Error(error);return raw;},
            async loadFilters(){try{
                const [classes,students,years,terms]=await Promise.all([this.get(endpoints.classes),this.get(endpoints.students),this.get(endpoints.years),this.get(`${endpoints.terms}?v=${Date.now()}`)]);
                this.classes=list(classes);this.students=list(students);this.years=list(years);this.terms=list(terms);
            }catch(e){console.error('Student bill filters failed:',e);this.toastHandler('error','Unable to load student bill filters.');}},
            async getReportData(){
                if(!this.classId||!this.academicYearId||!this.termId){this.toastHandler('warning','Please select Class, Academic Year and Term.');return;}
                if(this.isLoading)return;
                const selectedSet=new Set(this.selectedStudentIds.map(key));
                const options=this.studentOptions.filter(x=>this.studentScope==='all'||selectedSet.has(key(x.id)));
                if(!options.length){this.toastHandler('warning',this.studentScope==='all'?'No students found in the selected class.':'Please select at least one student.');return;}
                const sel={type:this.reportType,classId:this.classId,yearId:this.academicYearId,termId:this.termId,scope:this.studentScope,ids:options.map(x=>x.id)};
                this.isLoading=true;this.clearReport();
                try{
                    const title=sel.type==='extended'?'Student Bill - Extended':'Student Bill - Summary';
                    const names=['bills','studentBills','standard','supplementary','boarding','currencies','profile','header',...(sel.type==='extended'?['footers']:[])];
                    const values=await Promise.all(names.map(n=>n==='header'?this.get(endpoints.header,{params:{title}}):this.get(endpoints[n])));
                    const selectedNow=new Set(this.selectedStudentIds.map(key));
                    const current=this.studentOptions.filter(x=>this.studentScope==='all'||selectedNow.has(key(x.id))).map(x=>x.id);
                    if(sel.type!==this.reportType||sel.classId!==this.classId||sel.yearId!==this.academicYearId||sel.termId!==this.termId||sel.scope!==this.studentScope||JSON.stringify(sel.ids)!==JSON.stringify(current))return;
                    const data=Object.fromEntries(names.map((n,i)=>[n,n==='header'||n==='profile'?object(values[i]):list(values[i])]));
                    const yearBills=data.bills.filter(b=>same(pick(b,'academicYearId','AcademicYearId'),sel.yearId)&&same(pick(b,'termId','TermId'),sel.termId));
                    const infoMap=new Map();
                    for(const entry of data.studentBills){
                        const b=pick(entry,'billId','BillId'),s=studentId(entry);if(!b||!s)continue;
                        const k=JSON.stringify([key(b),key(s)]);if(!infoMap.has(k))infoMap.set(k,[]);infoMap.get(k).push(entry);
                    }
                    const reports=[],skipped=[];
                    for(const option of options){
                        const student=this.students.find(x=>same(id(x),option.id)&&same(pick(x,'classId','ClassId'),sel.classId));
                        if(!student){skipped.push(`${option.name} (student not found)`);continue;}
                        const match=[];let unverified=false;
                        for(const bill of yearBills){
                            const billed=nested(pick(bill,'students','Students')).find(x=>same(studentId(x),id(student))&&bool(pick(x,'toBeBilled','ToBeBilled')));
                            if(!billed)continue;
                            if(!has(bill,'isCancelled','IsCancelled','isCanceled','IsCanceled')){unverified=true;continue;}
                            if(bool(pick(bill,'isCancelled','IsCancelled','isCanceled','IsCanceled')))continue;
                            const billId=id(bill);const infos=infoMap.get(JSON.stringify([key(billId),key(id(student))]))||[];
                            if(!billId||!infos.length||infos.some(x=>!has(x,'isCanceled','IsCanceled','isCancelled','IsCancelled'))){unverified=true;continue;}
                            const cancelled=infos.map(x=>bool(pick(x,'isCanceled','IsCanceled','isCancelled','IsCancelled')));
                            if(cancelled.some(Boolean)&&cancelled.some(x=>!x)){unverified=true;continue;}
                            if(cancelled.every(Boolean))continue;
                            if(!isNumber(pick(billed,'amount','Amount'))){unverified=true;continue;}
                            match.push({bill,billed});
                        }
                        // A partial report could misstate both the term total and
                        // previous balance. Skip it when any bill cannot be verified.
                        if(unverified){skipped.push(`${option.name} (bill or cancellation status could not be verified)`);continue;}
                        if(!match.length){skipped.push(`${option.name} (no active student bills for this period)`);continue;}
                        reports.push(this.makeStudentBill(sel,student,match,data,title));
                    }
                    if(!reports.length){this.toastHandler('warning',`No student bills could be generated. ${skipped.join('; ')}`);return;}
                    this.reportPath=sel.type==='extended'?'/ReportTemplates/school/studentBillExtended.html':'/ReportTemplates/school/studentBillSummary.html';
                    this.reportTitle=title;this.reportData={students:reports};this.showReport=true;
                    if(skipped.length)this.toastHandler('warning',`Skipped ${skipped.length} student(s): ${skipped.join('; ')}`);
                }catch(e){console.error('Student bill report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to load student bills.');}
                finally{this.isLoading=false;}
            },
            makeStudentBill(sel,student,matches,d,title){
                const warnings=new Set(),rows=[],totals={1:0,2:0,3:0,other:0};let discountedCents=0;
                const feeLists={1:d.standard,2:d.supplementary,3:d.boarding};
                const label={1:'Standard',2:'Supplementary',3:'Boarding'};
                for(const {bill,billed} of matches){
                    const type=Number(pick(bill,'billTypeId','BillTypeId')),category=[1,2,3].includes(type)?type:'other';
                    if(category==='other')warnings.add('A bill has an unrecognized fee type; it is included under Other.');
                    // Amount is already net of any discount in the supplied bill page.
                    totals[category]+=cents(pick(billed,'amount','Amount'));
                    const discount=pick(billed,'discountAmount','DiscountAmount');
                    if(bool(pick(billed,'isDiscounted','IsDiscounted'))&&isNumber(discount))discountedCents+=cents(discount);
                    const details=nested(pick(bill,'details','Details'));
                    if(!details.length)warnings.add('A bill has no fee-item detail lines.');
                    for(const line of details){
                        const feeId=pick(line,'feeItemId','FeeItemId','feesItemId','FeesItemId','boardingItemId','BoardingItemId');
                        const item=(feeLists[type]||[]).find(x=>same(id(x),feeId));
                        const desc=text(pick(item,'name','Name','description','Description','itemName','ItemName'))||text(pick(line,'description','Description'))||text(feeId)||'Unknown fee item';
                        if(!item&&!text(pick(line,'description','Description')))warnings.add('Some fee-item names could not be resolved.');
                        const amount=pick(line,'amount','Amount');
                        if(!isNumber(amount))warnings.add('Some fee-item amounts are unavailable.');
                        rows.push({billNumber:text(pick(bill,'billNumber','BillNumber')),feeType:label[type]||'Other',description:desc,amount:isNumber(amount)?money(cents(amount)):'N/A'});
                    }
                }
                const total=totals[1]+totals[2]+totals[3]+totals.other;
                const balance=pick(student,'balanceDue','BalanceDue'),hasBalance=isNumber(balance);
                if(!hasBalance)warnings.add('Current balance is unavailable from GetStudentBios; previous balance and amount to pay are not shown.');
                const amountToPay=hasBalance?cents(balance):null;
                // This reproduces the old estimate, not a historical ledger balance.
                const previous=hasBalance?Math.max(0,amountToPay-total):null;
                const body=rows.map((r,i)=>`<tr><td class="num">${i+1}</td><td>${esc(r.billNumber)}</td><td>${esc(r.feeType)}</td><td>${esc(r.description)}</td><td class="num">${esc(r.amount)}</td></tr>`).join('');
                const table=`<table class="report-table"><thead><tr><th class="num">#</th><th>Bill Number</th><th>Fee Type</th><th>Description</th><th class="num">Amount</th></tr></thead><tbody>${body}</tbody></table>`;
                const year=this.yearOptions.find(x=>same(x.id,sel.yearId))?.name||'',term=this.termOptions.find(x=>same(x.id,sel.termId))?.name||'';
                const klass=this.classes.find(x=>same(id(x),sel.classId));
                const profile=d.profile,header=d.header,sig=pick(header,'signature','Signature');
                const show=bool(pick(profile,'showSignatureOnBills','ShowSignatureOnBills'))&&!!sig;
                const currencyId=pick(profile,'currencyId','CurrencyId','defaultCurrenyId','DefaultCurrenyId');
                const currency=(d.currencies||[]).find(x=>same(id(x),currencyId));
                const currencyName=text(pick(header,'currencyName','CurrencyName'))||text(pick(currency,'currencyName','CurrencyName','currencyCode','CurrencyCode'));
                const footerMessages=[];
                if(sel.type==='extended'){
                    const matching=(d.footers||[]).filter(f=>same(pick(f,'academicYearId','AcademicYearId'),sel.yearId)&&same(pick(f,'termId','TermId'),sel.termId));
                    matching.sort((a,b)=>Number(pick(a,'orderNumber','OrderNumber')||0)-Number(pick(b,'orderNumber','OrderNumber')||0));
                    for(const footer of matching){
                        const details=nested(pick(footer,'details','Details'));
                        const toSchool=bool(pick(footer,'toSchool','ToSchool')),toClass=bool(pick(footer,'toClass','ToClass'));
                        const applies=toSchool||(toClass&&details.some(x=>same(pick(x,'classId','ClassId'),sel.classId)))||(!toSchool&&!toClass&&details.some(x=>same(studentId(x),id(student))));
                        if(!applies&&details.some(x=>same(pick(x,'levelId','LevelId'),pick(klass,'levelId','LevelId')) && !hasId(pick(x,'classId','ClassId')) && !hasId(studentId(x))))warnings.add('A level-only footer was not applied; its scope needs confirmation.');
                        const msg=text(pick(footer,'message','Message'));if(applies&&msg)footerMessages.push(msg);
                    }
                }
                const h={schoolName:pick(header,'schoolName','SchoolName'),phoneNo:pick(header,'phoneNo','PhoneNo'),address:pick(header,'address','Address'),email:pick(header,'email','Email'),companyLogo:image(pick(header,'companyLogo','CompanyLogo')),
                    signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureCaption:show?'Authorised Signature':'',signatureLine:show?'1px solid #1f1f1f':'none',signatureMargin:show?36:0,
                    reportTitle:pick(header,'title','Title')||title,CurrentDate:today(),studentName:name(student),studentIdentifier:studentCode(student),className:pick(klass,'className','ClassName','name','Name'),period:[year,term].filter(Boolean).join(' - '),currencyName,
                    academicUserFeeTotal:money(totals[1]),supplementaryFeeTotal:money(totals[2]),boardingFeeTotal:money(totals[3]),otherFeeTotal:money(totals.other),otherFeeStyle:totals.other?'':'display:none',
                    discountTotal:money(discountedCents),totalAmount:money(total),previousBalance:previous===null?'N/A':money(previous),amountToPay:amountToPay===null?'N/A':money(amountToPay),
                    warnings:[...warnings].join('\n'),warningStyle:warnings.size?'':'display:none',footerMessages:footerMessages.join('\n'),footerStyle:footerMessages.length?'':'display:none'};
                return {...Object.fromEntries(Object.entries(h).map(([k,v])=>[k,esc(v)])),itemTable:table};
            }
        },
        async mounted(){await this.loadFilters();}
    });
    app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
