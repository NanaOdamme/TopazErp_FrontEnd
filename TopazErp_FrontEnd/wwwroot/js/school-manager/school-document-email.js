(() => {
    'use strict';
    const key=v=>String(v??'').trim().toLowerCase();
    const pick=(o,...names)=>{for(const n of names)if(o&&o[n]!==undefined&&o[n]!==null)return o[n];return '';};
    const unwrap=v=>{while(v&&typeof v==='object'&&!Array.isArray(v)){const k=['result','Result','items','Items','data','Data'].find(x=>v[x]!=null);if(!k)break;v=v[k];}return v;};
    const error=v=>{if(!v||typeof v!=='object'||Array.isArray(v))return '';if(v.success===false||v.Success===false||Number(v.code??v.Code)>=400)return String(pick(v,'message','Message')||'Request failed.');for(const k of ['result','Result','data','Data']){const e=error(v[k]);if(e)return e;}return '';};
    const truth=v=>v===true||v===1||key(v)==='true';
    const split=v=>String(v??'').split(/[,;\s]+/).map(s=>s.trim()).filter(Boolean);
    const validGuid=v=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&key(v)!=='00000000-0000-0000-0000-000000000000';
    window.extendSchoolDocumentEmail=(options,config)=>{
        const baseData=options.data, baseClear=options.methods.clearReport, generate=options.methods.getReportData;
        options.data=function(){return {...baseData.call(this),emailRecipients:[],emailProfile:{},emailReady:false,emailPreparing:false,emailSending:false,emailGeneration:0,emailStudentByPayment:{},emailReportLinks:[]};};
        options.methods.clearReport=function(){baseClear.call(this);this.emailReady=false;this.emailRecipients=[];this.emailStudentByPayment={};this.emailReportLinks=[];this.emailGeneration++;};
        options.methods.prepareEmails=async function(){
            if(this.emailPreparing||this.emailSending)return;
            this.emailPreparing=true;
            try{
                this.clearReport();
                await generate.call(this);
                if(!this.showReport)return;
                const token=this.emailGeneration, docs=this.reportData[config.loopKey],links=this.emailReportLinks.slice();
                if(!Array.isArray(docs)||!docs.length||docs.length!==links.length)throw Error('Unable to safely match generated documents to their students.');
                const identifiers=new Set();for(const link of links){if(!validGuid(link.guid)||!validGuid(link.studentId)||identifiers.has(key(link.guid)))throw Error('Invalid or duplicate document/student identifiers.');identifiers.add(key(link.guid));}
                const [contactRaw,settingsRaw]=await Promise.all([this.get('/SchoolManager/GetStContactRelationships'),this.get('/SchoolManager/GetSmEmailSettings')]);
                if(token!==this.emailGeneration)return;
                const e=error(contactRaw)||error(settingsRaw);if(e)throw Error(e);
                const contacts=unwrap(contactRaw),p=unwrap(settingsRaw);
                if(!Array.isArray(contacts)||!p||typeof p!=='object'||Array.isArray(p))throw Error('Unexpected contacts or SMTP settings response.');
                const configured=pick(p,'hasSchoolProfileSmtp','HasSchoolProfileSmtp'),email=pick(p,'primaryEmailAddress','PrimaryEmailAddress'),host=pick(p,'mailHostName','MailHostName'),port=pick(p,'portNumber','PortNumber'),ssl=pick(p,'isSSLEnabled','IsSSLEnabled'),sender=pick(p,'senderName','SenderName');
                if(typeof configured!=='boolean'||typeof email!=='string'||typeof host!=='string'||typeof sender!=='string'||typeof ssl!=='boolean'||!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid SMTP settings response. Check SchoolManager controller JSON serialization.');
                const studentMap={};const recipients=links.map((link,i)=>{
                    const seen=new Set(),emails=[];
                    for(const c of contacts){if(key(pick(c,'studentId','StudentId'))!==key(link.studentId)||!truth(pick(c,'isLegalGuardian','IsLegalGuardian')))continue;for(const address of split(pick(c,'email','Email')))if(!seen.has(key(address))){seen.add(key(address));emails.push(address);}}
                    studentMap[key(link.guid)]=link.studentId;
                    return{guid:link.guid,label:link.label||link.studentId,emails,selected:!!emails.length,fileName:`${config.filePrefix}_${link.fileLabel||link.guid}`,data:{[config.loopKey]:[docs[i]]}};
                });
                this.emailStudentByPayment=studentMap;this.emailProfile=p;this.emailRecipients=recipients;this.emailReady=true;
                const missing=recipients.filter(r=>!r.emails.length).length;if(missing)this.toastHandler('warning',`${missing} document(s) have no legal guardian email and are not selected.`);
                if(!configured)this.toastHandler('warning','Configure SMTP in the School Profile before sending.');
            }catch(e){this.emailReady=false;this.emailRecipients=[];this.toastHandler('error',e.response?.data?.message||e.message||'Unable to prepare emails.');}
            finally{this.emailPreparing=false;}
        };
        // PdfEmailSender uses the payment ID as its unique per-row/cache key; the supplied
        // SchoolManager action requires the corresponding student's ID in its guid field.
        options.methods.sendReceiptEmail=async function(payload,{signal}={}){
            const studentId=this.emailStudentByPayment[key(payload.guid)];
            if(!this.emailReady||!validGuid(studentId)||!validGuid(payload.guid)||!payload.pdfBlob||payload.attachments)throw Error('Unable to verify receipt/student pairing.');
            const fd=new FormData();fd.append('guid',studentId);for(const address of payload.emails)fd.append('emails',address);
            fd.append('subject',payload.subject||'');fd.append('body',payload.body||'');fd.append('isBodyHtml',String(payload.isBodyHtml));fd.append('fileName',payload.fileName);fd.append('pdfFile',payload.pdfBlob,payload.fileName);
            const response=await fetch('/SchoolManager/SendPaymentReportEmail',{method:'POST',body:fd,signal});
            const json=await response.json().catch(()=>({}));if(!response.ok||json.success!==true)throw Error(json.message||`Email dispatch failed (HTTP ${response.status}).`);return json;
        };
        options.methods.onEmailSent=function(e){this.toastHandler('success',`Sent to ${e.emails.join(', ')}`);};
        options.methods.onEmailError=function(e){this.toastHandler('error',`Failed to send: ${e.error}`);};
        options.methods.onEmailComplete=function(e){this.emailSending=false;this.toastHandler(e.failed?'warning':'success',`Email dispatch: ${e.sent} sent, ${e.failed} failed${e.cancelled?' (cancelled)':''}.`);};
    };
})();
