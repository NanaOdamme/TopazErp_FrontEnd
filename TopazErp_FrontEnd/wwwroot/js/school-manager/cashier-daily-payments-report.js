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
    const bool=v=>{if(v===true||v===1||['true','1'].includes(key(v)))return true;if(v===false||v===0||['false','0'].includes(key(v)))return false;return null;};
    const esc=v=>String(v??'').replace(/[&<>"'{}]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;','{':'&#123;','}':'&#125;'}[c]));
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(k=>v[k]!==undefined&&v[k]!==null);if(!k)break;v=v[k];}return v;};
    const list=v=>{v=unwrap(v);return Array.isArray(v)?v:[];};
    const object=v=>{v=unwrap(v);if(Array.isArray(v))return v.length?object(v[0]):{};return v&&typeof v==='object'?v:{};};
    const errorInfo=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400){const e=pick(v,'message','Message','error','Error');return text(typeof e==='object'?pick(e,'message','Message'):e)||'Unable to load data.';}for(const k of ['result','Result','data','Data'])if(v[k]!=null){const e=errorInfo(v[k]);if(e)return e;}return '';};
    const number=v=>{if(v===null||v===undefined||text(v)==='')return null;const n=Number(v);return Number.isFinite(n)?n:null;};
    const money=v=>{const n=number(v);if(n===null)return 'N/A';const s=Math.abs(n).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});return n<0?`(${s})`:s;};
    const status=v=>{const b=bool(v);return b===null?'Unknown':b?'Yes':'No';};
    const pixel='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    const image=v=>!v?pixel:/^(data:image\/|https?:\/\/)/i.test(text(v))?text(v):`data:image/jpeg;base64,${text(v)}`;
    const app=Vue.createApp({
        data(){return{startDate:isoDate(new Date()),endDate:isoDate(new Date()),isLoading:false,showReport:false,reportData:{},reportPath:'/ReportTemplates/school/cashierDailyPayments.html',reportTitle:'Cashier Daily Payments',viewerColor:'#0645e7',requestSeq:0};},
        watch:{startDate(){this.clearReport();},endDate(){this.clearReport();}},
        methods:{
            clearReport(){this.requestSeq++;this.showReport=false;this.reportData={};},
            toastHandler(type,message){if(typeof Swal==='undefined'){console.warn(message);return;}Swal.fire({toast:true,position:'top-end',icon:type,title:message,showConfirmButton:false,timer:6000,timerProgressBar:true});},
            async get(url,config){return(await axios.get(url,config)).data;},
            async getReportData(){
                if(this.isLoading)return;
                const startDate=isoDate(this.startDate),endDate=isoDate(this.endDate);
                if(!startDate||!endDate){this.toastHandler('warning','Select start and end dates.');return;}
                if(startDate>endDate){this.toastHandler('warning','Start Date cannot be after End Date.');return;}
                const sel={startDate,endDate};this.clearReport();const seq=this.requestSeq;this.isLoading=true;
                const current=()=>seq===this.requestSeq&&sel.startDate===isoDate(this.startDate)&&sel.endDate===isoDate(this.endDate);
                try{
                    const [raw,header,profile]=await Promise.all([this.get('/SchoolManager/GetCashierDailyPayments',{params:sel}),this.get('/SchoolManager/GetReportHeader',{params:{title:this.reportTitle}}),this.get('/SchoolManager/GetSchoolProfile')]);
                    if(!current())return;const e=errorInfo(raw)||errorInfo(header)||errorInfo(profile);if(e){this.toastHandler('warning',e);return;}
                    const data=list(raw);if(!data.length){this.toastHandler('warning','No cashier payments found for the selected date range.');return;}
                    const records=data.map(r=>{
                        const code=text(pick(r,'currencyCode','CurrencyCode')),name=text(pick(r,'currencyName','CurrencyName'));
                        const currencyKey=code?`code:${key(code)}`:name?`name:${key(name)}`:'unknown';
                        const currencyLabel=[name,code&&key(code)!==key(name)?code:''].filter(Boolean).join(' - ')||'Unknown currency';
                        return{raw:r,currencyKey,currencyLabel,paidAmount:number(pick(r,'paidAmount','PaidAmount'))};
                    });
                    // Keep unidentifiable currencies separate from identified codes.
                    const labels=new Map();for(const r of records){const k=key(r.currencyLabel);if(!labels.has(k))labels.set(k,new Set());labels.get(k).add(r.currencyKey);}
                    for(const r of records)if(labels.get(key(r.currencyLabel)).size>1)r.currencyLabel+=` (${r.currencyKey})`;
                    const groups=new Map();for(const r of records){if(!groups.has(r.currencyKey))groups.set(r.currencyKey,[]);groups.get(r.currencyKey).push(r);}
                    const totalsBody=[...groups.values()].sort((a,b)=>a[0].currencyLabel.localeCompare(b[0].currencyLabel)).map(g=>{
                        const total=g[0].currencyKey==='unknown'||g.some(x=>x.paidAmount===null)?'N/A':money(g.reduce((n,r)=>n+r.paidAmount,0));
                        return `<tr><td>${esc(g[0].currencyLabel)}</td><td class="num">${esc(total)}</td></tr>`;
                    }).join('');
                    const totalsTable=`<table class="report-table totals-table"><thead><tr><th>Currency</th><th class="num">Total Paid</th></tr></thead><tbody>${totalsBody}</tbody></table>`;
                    const rows=records.map((entry,i)=>{const r=entry.raw,rawDate=pick(r,'paymentDate','PaymentDate');return{rowNumber:i+1,studentName:esc(pick(r,'studentName','StudentName')),regNo:esc(pick(r,'regNo','RegNo')),className:esc(pick(r,'className','ClassName')),
                        userName:esc(pick(r,'userName','UserName')),userId:esc(pick(r,'userId','UserId')),paymentDate:esc(isoDate(rawDate)||text(rawDate)),currency:esc(entry.currencyLabel),paidAmount:money(entry.paidAmount),
                        modeOfPayment:esc(pick(r,'modeOfPayment','ModeOfPayment')),chequeNo:esc(pick(r,'chequeNo','ChequeNo')),bankDetail:esc(pick(r,'bankDetail','BankDetail')),receiptNo:esc(pick(r,'receiptNo','ReceiptNo')),
                        isProcessed:status(pick(r,'isProcessed','IsProcessed')),isPosted:status(pick(r,'isPosted','IsPosted')),balance:money(pick(r,'balance','Balance'))};});
                    const h=object(header),p=object(profile),sig=pick(h,'signature','Signature'),show=bool(pick(p,'showSignature','ShowSignature'))===true&&!!sig;
                    if(!text(pick(h,'schoolName','SchoolName')))this.toastHandler('warning','The report header returned no school name. Check GetReportHeader data.');
                    const base={schoolName:pick(h,'schoolName','SchoolName'),phoneNo:pick(h,'phoneNo','PhoneNo'),address:pick(h,'address','Address'),email:pick(h,'email','Email'),companyLogo:image(pick(h,'companyLogo','CompanyLogo')),
                        signature:show?image(sig):pixel,signatureHeight:show?64:0,signatureLine:show?'1px solid #1f1f1f':'none',signatureCaption:show?'Authorised Signature':'',signatureMargin:show?36:0,
                        reportTitle:pick(h,'title','Title')||this.reportTitle,CurrentDate:isoDate(new Date()),startDate:sel.startDate,endDate:sel.endDate,rowCount:rows.length};
                    this.reportData={...Object.fromEntries(Object.entries(base).map(([k,v])=>[k,esc(v)])),rows,totalsTable};this.showReport=true;
                }catch(e){if(current()){console.error('Cashier daily payments report failed:',e);this.toastHandler('error',e.response?.data?.error?.message||e.response?.data?.message||e.message||'Unable to generate the cashier daily payments report.');}}
                finally{this.isLoading=false;}
            }
        }
    });app.use(WSelectPlugin);app.component('PdfViewer',PdfViewer);app.mount('#app');
})();
