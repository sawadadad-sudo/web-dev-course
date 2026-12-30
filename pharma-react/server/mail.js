import nodemailer from 'nodemailer';

const {SMTP_HOST:host, SMTP_PORT, SMTP_USER:user, SMTP_PASSWORD:pass, SMTP_FROM}=process.env;
const port=Number(SMTP_PORT||465);
const from=SMTP_FROM||user;
const local=['localhost','127.0.0.1'].includes(host);
const mail=host&&from&&(local||(user&&pass))?nodemailer.createTransport({
  host,port,secure:port===465,requireTLS:!local&&port!==465,
  auth:user&&pass?{user,pass}:undefined,
  connectionTimeout:6000,greetingTimeout:6000,socketTimeout:10000,
  disableFileAccess:true,disableUrlAccess:true
}):null;
export function validAddress(s){
  return typeof s==='string'&&s.length<=254&&/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(s);
}

export async function receipt(to,id,total,lines){
  if(!to||!mail)return 'off';
  try{
    const result=await mail.sendMail({from,to,subject:'ФармаМаркет · Заказ №'+id,
      text:['ФармаМаркет','Заказ №'+id,'',...lines,'','Итого '+total+' ₽',
        'Учебное подтверждение заказа. Денежные средства не списаны. Не является кассовым чеком.'].join('\n')});
    return result.accepted.length?'sent':'failed';
  }catch{return 'failed'}
}
