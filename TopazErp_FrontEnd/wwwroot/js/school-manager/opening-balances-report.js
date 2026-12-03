(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const same=(a,b)=>!!key(a)&&key(a)===key(b);
    const hasId=v=>!!text(v)&&key(v)!=='00000000-0000-0000-0000-000000000000';
    const bool=v=>{if(v===true||v===1||['true','1'].includes(key(v)))return true;if(v===false||v===0||['false','0'].includes(key(v)))return false;return null;};
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const list=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const number=v=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
    const money=v=>{const n=number(v);if(n===null)return 'N/A';const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return n<0?`(${s})`:s;};
    const date=v=>{const s=text(v);if(!s||s.startsWith('0001-01-01'))return '';const m=/^(\d{4}-\d{2}-\d{2})/.exec(s);if(m)return m[1];const d=/\/Date\((-?\d+)/.exec(s);if(d){const x=new Date(Number(d[1]));if(!isNaN(x.getTime()))return `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;}return s;};
    const today=()=>{const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const types=[{id:'student',name:'Student Opening Balances',path:'/ReportTemplates/school/studentOpeningBalances.html',endpoint:'/SchoolManager/GetStudentsOpeningBalanceReport'},
        {id:'class',name:'Class Opening Balances',path:'/ReportTemplates/school/classOpeningBalances.html',endpoint:'/SchoolManager/GetClassOpeningBalances'}];
    const sum=(rows,field,known=true)=>!known||rows.some(r=>r[field]===null)?'N/A':money(rows.reduce((n,r)=>n+r[field],0));
    const group=(rows,fn)=>{const map=new Map();for(const r of rows){const k=JSON.stringify(fn(r));if(!map.has(k))map.set(k,[]);map.get(k).push(r);}return [...map.values()];};
    const app=Vue.createApp({
        data(){return{reportType:'student',reportTypes:types,academicYearId:'',classId:'',postedFilter:'all',years:[],classes:[],filtersLoading:false,filtersError:'',isLoading:false,showReport:false,reportData:{},reportPath:'',reportTitle:'Opening Balances',viewerColor:'#0645e7',requestSeq:0};},
        computed:{
            yearOptions(){return this.years.map(x=>({id:text(pick(x,'id','Id','academicYearId','AcademicYearId')),name:text(pick(x,'name','Name','academicYearName','AcademicYearName','yearName','YearName'))})).filter(x=>x.id&&x.name);},
            classOptions(){return this.classes.map(x=>({id:text(pick(x,'id','Id','classId','ClassId')),name:text(pick(x,'className','ClassName','name','Name'))})).filter(x=>x.id&&x.name).sort((a,b)=>a.name.localeCompare(b.name));}
        },
        watch:{reportType(){this.clearReport();},academicYearId(){this.clearReport();},classId(){this.clearReport();},postedFilter(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async loadFilters(){if(this.filtersLoading)return;this.filtersLoading=true;this.filtersError='';try{const [years,classes]=await Promise.all([this.get('/SchoolManager/GetAcademicYears'),this.get('/SchoolManager/GetLevelClasses')]);const e=errorInfo(years)||errorInfo(classes);if(e)throw Error(e);this.years=list(years);this.classes=list(classes);}catch(e){console.error('Opening balance filters failed:',e);this.filtersError='Unable to load academic years and classes.';this.toastHandler('error',this.filtersError);}finally{this.filtersLoading=false;}},
            async getReportData(){
                if(this.isLoading)return;if(this.filtersLoading||this.filtersError){this.toastHandler('warning','Load the report filters first.');return;}
                const type=types.find(x=>x.id===this.reportType);if(!type){this.toastHandler('warning','Select a report type.');return;}
                const sel={type:type.id,yearId:this.academicYearId,classId:this.classId,posted:this.postedFilter};this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                const current=()=>seq===this.requestSeq&&sel.type===this.reportType&&sel.yearId===this.academicYearId&&sel.classId===this.classId&&sel.posted===this.postedFilter;
                try{
                    const [raw,head,profile]=await Promise.all([this.get(type.endpoint),this.get('/SchoolManager/GetReportHeader',{params:{title:type.name}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(!current())return;const error=errorInfo(raw)||errorInfo(head)||errorInfo(profile);if(error){this.toastHandler('warning',error);return;}
                    const data=list(raw).filter(r=>(!sel.yearId||same(pick(r,'academicYearId','AcademicYearId'),sel.yearId))&&(!sel.classId||same(pick(r,'classId','ClassId'),sel.classId))&&(sel.posted==='all'||bool(pick(r,'isPosted','IsPosted'))===(sel.posted==='posted')));
                    if(!data.length){this.toastHandler('warning','No opening balances found for the selected criteria.');return;}
                    const records=data.map((r,i)=>{
                        const yearId=text(pick(r,'academicYearId','AcademicYearId')),classId=text(pick(r,'classId','ClassId')),currencyId=text(pick(r,'currencyId','CurrencyId'));
                        const code=text(pick(r,'currencyCode','CurrencyCode')),currencyName=text(pick(r,'currencyName','CurrencyName'));
                        const currencyKey=hasId(currencyId)?`id:${key(currencyId)}`:code?`code:${key(code)}`:'unknown';
                        const currencyLabel=[currencyName,code&&key(code)!==key(currencyName)?code:''].filter(Boolean).join(' - ')||(hasId(currencyId)?`Currency ${currencyId}`:'Unknown currency');
                        return{index:i,yearId,classId,currencyId,currencyKey,currencyLabel,yearName:text(pick(r,'academicYearName','AcademicYearName'))||this.yearOptions.find(x=>same(x.id,yearId))?.name||(hasId(yearId)?yearId:'Unknown year'),className:text(pick(r,'className','ClassName'))||this.classOptions.find(x=>same(x.id,classId))?.name||(hasId(classId)?classId:'Unknown class'),
                            studentName:text(pick(r,'studentName','StudentName')),regNo:text(pick(r,'regNo','RegNo'))||text(pick(r,'studentIdentifier','StudentIdentifier')),date:date(pick(r,'date','Date')),posted:bool(pick(r,'isPosted','IsPosted')),amount:number(pick(r,'amount','Amount')),balance:number(pick(r,'balance','Balance'))};
                    });
                    // If distinct currency IDs share the same label, make them distinguishable.
                    const labelKeys=new Map();for(const r of records){const label=key(r.currencyLabel);if(!labelKeys.has(label))labelKeys.set(label,new Set());labelKeys.get(label).add(r.currencyKey);}
                    for(const r of records)if(labelKeys.get(key(r.currencyLabel)).size>1)r.currencyLabel+=` (${hasId(r.currencyId)?r.currencyId:r.currencyKey})`;
                    const currencyGroups=group(records,r=>[r.currencyKey]).sort((a,b)=>a[0].currencyLabel.localeCompare(b[0].currencyLabel));
                    const totalsBody=currencyGroups.map(g=>`<tr><td>${esc(g[0].currencyLabel)}</td><td class="num">${esc(sum(g,'amount',g[0].currencyKey!=='unknown'))}</td><td class="num">${esc(sum(g,'balance',g[0].currencyKey!=='unknown'))}</td></tr>`).join('');
                    const totalsTable=`<table class="report-table totals-table"><thead><tr><th>Currency</th><th class="num">Total Amount</th><th class="num">Total Balance</th></tr></thead><tbody>${totalsBody}</tbody></table>`;
                    let rows;
                    if(type.id==='student'){
                        records.sort((a,b)=>a.className.localeCompare(b.className)||a.studentName.localeCompare(b.studentName)||a.date.localeCompare(b.date));
                        rows=records.map((r,i)=>({rowNumber:i+1,academicYearName:esc(r.yearName),className:esc(r.className),regNo:esc(r.regNo),studentName:esc(r.studentName),currency:esc(r.currencyLabel),date:esc(r.date),posted:r.posted===null?'Unknown':r.posted?'Yes':'No',amount:money(r.amount),balance:money(r.balance)}));
                    }else{
                        const groups=group(records,r=>[hasId(r.yearId)?key(r.yearId):`unknown-${r.index}`,hasId(r.classId)?key(r.classId):`unknown-${r.index}`,r.currencyKey]);
                        groups.sort((a,b)=>a[0].yearName.localeCompare(b[0].yearName)||a[0].className.localeCompare(b[0].className)||a[0].currencyLabel.localeCompare(b[0].currencyLabel));
                        rows=groups.map((g,i)=>({rowNumber:i+1,academicYearName:esc(g[0].yearName),className:esc(g[0].className),currency:esc(g[0].currencyLabel),recordCount:g.length,amount:sum(g,'amount',g[0].currencyKey!=='unknown'),balance:sum(g,'balance',g[0].currencyKey!=='unknown')}));
                    }
                    const h=object(head),p=object(profile),sig=pick(h,'signature','Signature'),show=bool(pick(p,'showSignature','ShowSignature'))===true&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||type.name,CurrentDate:today(),academicYearName:this.yearOptions.find(x=>same(x.id,sel.yearId))?.name||'All years',className:this.classOptions.find(x=>same(x.id,sel.classId))?.name||'All classes',postedLabel:sel.posted==='posted'?'Posted':sel.posted==='unposted'?'Unposted':'All',rowCount:records.length};
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows,totalsTable};this.reportPath=type.path;this.reportTitle=type.name;this.showReport=true;
                }catch(e){if(current()){console.error('Opening balances report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the opening balances report.');}}
                finally{this.isLoading=false;}
            }
        },
        async mounted(){await this.loadFilters();}
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
