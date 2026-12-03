(() => {
    'use strict';
    const pick=(o,...keys)=>{for(const k of keys)if(o&&o[k]!==undefined&&o[k]!==null)return o[k];return '';};
    const text=v=>String(v??'').trim();
    const key=v=>text(v).toLowerCase();
    const truth=v=>v===true||v===1||key(v)==='true';
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const list=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const pad=v=>String(v).padStart(2,'0');
    const localDate=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
    const isoDate=value=>{
        if(value===null||value===undefined||value==='')return '';
        if(typeof value==='string'){
            const s=value.trim();if(!s||s.startsWith('0001-01-01'))return '';
            const iso=/^(\d{4}-\d{2}-\d{2})/.exec(s);if(iso)return iso[1];
            const dotnet=/\/Date\((-?\d+)/.exec(s);if(dotnet){const d=new Date(Number(dotnet[1]));return isNaN(d.getTime())?'':localDate(d);}
            const m=/^(\d{1,2})[/-]([A-Za-z]{3})[/-](\d{4})$/.exec(s);const months={jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12'};
            if(m&&months[m[2].toLowerCase()])return `${m[3]}-${months[m[2].toLowerCase()]}-${pad(m[1])}`;
            const dmy=/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);if(dmy)return `${dmy[3]}-${pad(dmy[2])}-${pad(dmy[1])}`;
        }
        const d=value instanceof Date?value:new Date(value);return isNaN(d.getTime())?'':localDate(d);
    };
    const number=v=>{
        if(v===null||v===undefined||text(v)==='')return null;
        let s=text(v).replace(/,/g,'');if(/^\(.*\)$/.test(s))s='-'+s.slice(1,-1);
        const n=Number(s);return Number.isFinite(n)?n:null;
    };
    const amount=v=>{const n=number(v);if(n===null)return '';const rounded=Math.round(n*100)/100;const shown=Math.abs(rounded).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return rounded<0?`(${shown})`:shown;};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const blank=()=>({currencyName:'',batchNumber:'',transactionDate:'',debitAmount:'',creditAmount:'',accountName:'',schoolName:'',description:'',referenceNumber:'',rowClass:''});
    const groupRows=rows=>{
        const groups=new Map();
        for(const r of rows){
            const code=text(pick(r,'currencyCode','CurrencyCode')),name=text(pick(r,'currencyName','CurrencyName'));
            const groupKey=code?`code:${key(code)}`:name?`name:${key(name)}`:'unknown';
            if(!groups.has(groupKey))groups.set(groupKey,{label:[name,code&&key(code)!==key(name)?code:''].filter(Boolean).join(' - ')||'Currency not specified',known:!!(name||code),rows:[]});
            groups.get(groupKey).rows.push(r);
        }
        const output=[];
        for(const g of groups.values()){
            output.push({...blank(),currencyName:esc(g.label),rowClass:'group-header'});
            const sum={debit:0,credit:0},valid={debit:true,credit:true};
            for(const r of g.rows){
                const debit=pick(r,'debitAmount','DebitAmount'),credit=pick(r,'creditAmount','CreditAmount');
                const d=number(debit),c=number(credit);if(d===null)valid.debit=false;else sum.debit+=d;if(c===null)valid.credit=false;else sum.credit+=c;
                output.push({...blank(),rowClass:'data-row',batchNumber:esc(pick(r,'batchNumber','BatchNumber')),transactionDate:esc(isoDate(pick(r,'transactionDate','TransactionDate'))||text(pick(r,'transactionDate','TransactionDate'))),
                    debitAmount:esc(d===null?text(debit):amount(d)),creditAmount:esc(c===null?text(credit):amount(c)),accountName:esc(pick(r,'accountName','AccountName')),
                    // The SchoolManager DTO spells this field SchooName.
                    schoolName:esc(pick(r,'schooName','SchooName','schoolName','SchoolName')),description:esc(pick(r,'description','Description')),referenceNumber:esc(pick(r,'referenceNumber','ReferenceNumber'))});
            }
            output.push({...blank(),currencyName:esc(`Total ${g.label}`),debitAmount:g.known&&valid.debit?amount(sum.debit):'N/A',creditAmount:g.known&&valid.credit?amount(sum.credit):'N/A',rowClass:'group-total'});
        }
        return output;
    };
    const app=Vue.createApp({
        data(){const today=localDate(new Date());return{startDate:today,endDate:today,showMultiCurrency:false,isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/glTransactions.html',reportTitle:'School G/L Transactions',viewerColor:'#0645e7',requestSeq:0};},
        watch:{startDate(){this.clearReport();},endDate(){this.clearReport();},showMultiCurrency(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async getReportData(){
                if(this.isLoading)return;
                const startDate=isoDate(this.startDate),endDate=isoDate(this.endDate);
                if(!startDate||!endDate){this.toastHandler('warning','Select start and end dates.');return;}
                if(startDate>endDate){this.toastHandler('warning','Start Date cannot be after End Date.');return;}
                const sel={startDate,endDate,isMultiCurrency:this.showMultiCurrency};
                this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                try{
                    const [raw,header,profile]=await Promise.all([this.get('/SchoolManager/GetGlTransaction',{params:sel}),this.get('/SchoolManager/GetReportHeader',{params:{title:this.reportTitle}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(seq!==this.requestSeq||sel.startDate!==isoDate(this.startDate)||sel.endDate!==isoDate(this.endDate)||sel.isMultiCurrency!==this.showMultiCurrency)return;
                    const e=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(e){this.toastHandler('warning',e);return;}
                    const data=list(raw);if(!data.length){this.toastHandler('warning','No G/L transaction data was returned.');return;}
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=truth(pick(p,'showSignature','ShowSignature'))&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||this.reportTitle,CurrentDate:localDate(new Date()),startDate:sel.startDate,endDate:sel.endDate,multiCurrencyLabel:sel.isMultiCurrency?'Yes':'No'};
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows:groupRows(data)};this.showReport=true;
                }catch(e){if(seq===this.requestSeq){console.error('School G/L transactions report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to get G/L transaction data.');}}
                finally{this.isLoading=false;}
            }
        }
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
