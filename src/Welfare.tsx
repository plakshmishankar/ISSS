import { useEffect, useState, type FormEvent } from "react";
import { client, type Scope } from "./identity";
import { Search, Table } from "./Directory";
import { Blocks } from "./Content";
import EventPromotion from "./EventPromotion";

type FieldType = "text" | "number" | "date" | "select" | "multiple" | "file" | "consent";
type Field = {id:string; label:string; type:FieldType; required:boolean; options?:string[]; min?:number|string; max?:number|string};
type Programme = {
  id:string; slug:string; title:string; category:string; header:string; logo:string|null; description:string;
  eligibility:string; instructions:string; opens:string; deadline:string; budget:number; status:string;
  version:number; retention_days:number; consent:string|null; fields:Field[]|null;
  role?:"coordinator"|"reviewer"|"caseworker"; coordinator?:string; accepting?:boolean; beneficiaries?:number|null;
  team?:{person:string;role:string}[];
};
type Case = {
  id:string; reference:number; applicant?:string; email?:string; status:string; duplicate:boolean; eligible:boolean|null;
  answers?:Record<string,unknown>; form:Field[]; files:{field:string;asset:string;verified:boolean}[];
  assistance:number|null; decision_note?:string; decision_reason?:string; retain_until:string; purged_at:string|null; finance_request:string|null;
};
type Translate = (en:string,ta:string)=>string;
const types: Record<FieldType,[string,string]> = {
  text:["Text","உரை"],number:["Number","எண்"],date:["Date","தேதி"],select:["Dropdown","கீழிறங்கும் பட்டியல்"],
  multiple:["Multiple choice","பல தேர்வுகள்"],file:["Document","ஆவணம்"],consent:["Acknowledgement","ஒப்புதல்"],
};
const labels: Record<string,[string,string]> = {
  draft:["Draft","வரைவு"],published:["Published","வெளியிடப்பட்டது"],open:["Applications open","விண்ணப்பங்கள் திறந்துள்ளன"],
  closed:["Applications closed","விண்ணப்பங்கள் மூடப்பட்டன"],review:["Review","மதிப்பாய்வு"],approval:["Approval","ஒப்புதல்"],
  assistance:["Assistance underway","உதவி நடைபெறுகிறது"],completed:["Completed","நிறைவடைந்தது"],archived:["Archived","காப்பகத்தில்"],
  received:["Received","பெறப்பட்டது"],information:["Information requested","கூடுதல் தகவல் கோரப்பட்டது"],verified:["Verified","சரிபார்க்கப்பட்டது"],
  recommended:["Assessed","மதிப்பிடப்பட்டது"],approved:["Approved","ஒப்புதல் அளிக்கப்பட்டது"],rejected:["Rejected","நிராகரிக்கப்பட்டது"],provided:["Assistance provided","உதவி வழங்கப்பட்டது"],
};
const categories: [string,string][] = [
  ["Educational scholarships","கல்வி உதவித்தொகை"],["Student financial assistance","மாணவர் நிதி உதவி"],
  ["Medical assistance","மருத்துவ உதவி"],["Community welfare","சமூக நலன்"],["Financial hardship","நிதி நெருக்கடி"],["Other initiatives","பிற முயற்சிகள்"],
];
const programmePath=(slug:string)=>"/programmes/"+encodeURIComponent(slug);
const localDate=(v:string,l:number)=>new Date(v).toLocaleString(l?"ta":"en");
const localInput=(v:string)=>v?new Date(Date.parse(v)-new Date(v).getTimezoneOffset()*60000).toISOString().slice(0,16):"";
const csv=(v:unknown)=>'"'+String(v??"").replace(/^[\s]*[=+@-]|^[\t\r\n]/,"'$&").replaceAll('"','""')+'"';
function download(blob:Blob,name:string) {
  const url=URL.createObjectURL(blob);
  const a=document.createElement("a"); a.href=url; a.download=name; a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function Notice({status,t}:{status:string;t:Translate}) {
  return <p role="status">{status==="ok"?t("Saved.","சேமிக்கப்பட்டது."):status==="error"?t("The request was not accepted. Check access, dates and values.","கோரிக்கை ஏற்கப்படவில்லை. அணுகல், தேதி மற்றும் மதிப்புகளைச் சரிபார்க்கவும்."):""}</p>;
}
function ProgrammeCard({p,l,preview=false}:{p:Programme;l:number;preview?:boolean}) {
  const t:Translate=(en,ta)=>l?ta:en;
  return <article className="welfare-card">
    {p.logo&&<div className="event-logo"><Blocks preview={preview} blocks={[{kind:"image",url:p.logo,text:p.header||p.title}]} /></div>}
    {p.header&&<p>{p.header}</p>}<h3>{p.title}</h3>
    <p>{p.category} · {labels[p.status]?.[l]}</p>
    <p>{p.description}</p>
    <dl><dt>{t("Eligibility","தகுதி")}</dt><dd>{p.eligibility}</dd>
      <dt>{t("Application window","விண்ணப்ப காலம்")}</dt>
      <dd><time dateTime={p.opens}>{localDate(p.opens,l)}</time> – <time dateTime={p.deadline}>{localDate(p.deadline,l)}</time></dd>
      {p.instructions&&<><dt>{t("How to apply","விண்ணப்பிக்கும் முறை")}</dt><dd>{p.instructions}</dd></>}
      {p.beneficiaries!=null&&<><dt>{t("People assisted","உதவி பெற்றோர்")}</dt><dd>{p.beneficiaries}</dd></>}
    </dl>
  </article>;
}
function Promotion({p,l,preview}:{p:Programme;l:number;preview:boolean}) {
  return <EventPromotion event={{slug:p.slug,title:p.title,header:p.header,logo:p.logo,
    starts:p.opens,ends:p.deadline,venue:p.category,sponsors:""}} locale={l?"ta":"en"} path={programmePath(p.slug)} preview={preview}/>;
}

function ApplicationForm({p,l,manual,onComplete}:{p:Programme;l:number;manual?:boolean;onComplete?:()=>void}) {
  const [result,setResult]=useState<number>();
  const [busy,setBusy]=useState(false);
  const [failure,setFailure]=useState(false);
  const t:Translate=(en,ta)=>l?ta:en;
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form=event.currentTarget;
    const values=new FormData(form);
    const answers: Record<string,unknown>={};
    const payload=new FormData();
    for(const f of p.fields??[]) {
      const value=values.get(f.id);
      if(f.type==="file") {
        if(value instanceof File&&value.size) payload.append("file:"+f.id,value);
      } else if(f.type==="multiple") {
        const choices=values.getAll(f.id);
        if(choices.length) answers[f.id]=choices;
        else if(f.required) {setFailure(true);return;}
      } else if(value!==null&&value!==""){
        answers[f.id]=f.type==="number"?Number(value):f.type==="consent"?true:value;
      }
    }
    for(const [key,value] of Object.entries({programme:p.id,version:String(p.version),name:String(values.get("_name")),email:String(values.get("_email")),
       consent:values.has("_consent")?"yes":"no",manual:manual?"yes":"no",answers:JSON.stringify(answers)})) payload.set(key,value);
    setBusy(true);setFailure(false);
    try {
      const response=await client!.functions.invoke("welfare-intake",{body:payload});
      if(response.error||!Number.isSafeInteger(response.data?.reference)) throw new Error();
      setResult(response.data.reference);
      form.reset();
      onComplete?.();
    } catch {setFailure(true);} finally { setBusy(false); }
  }
  return <form className="trust-form" onSubmit={(e)=>void submit(e)}>
    <h3>{manual?t("Enter application for applicant","விண்ணப்பத்தைப் பதிவு செய்"):t("Apply","விண்ணப்பிக்கவும்")}</h3>
    <label>{t("Applicant name","விண்ணப்பதாரரின் பெயர்")} <input name="_name" required maxLength={120} autoComplete="name"/></label>
    <label>{t("Email","மின்னஞ்சல்")} <input name="_email" type="email" required maxLength={254} autoComplete="email"/></label>
    {(p.fields??[]).map((field)=>{
      if(field.type==="multiple") return <fieldset key={field.id}><legend>{field.label}{field.required?" *":""}</legend>
        {field.options?.map(o=><label key={o}><input type="checkbox" name={field.id} value={o}/> {o}</label>)}</fieldset>;
      if(field.type==="select") return <label key={field.id}>{field.label}<select name={field.id} required={field.required}><option value="">—</option>
        {field.options?.map(o=><option key={o}>{o}</option>)}</select></label>;
      return <label key={field.id}>{field.label}<input name={field.id}
        type={field.type==="consent"?"checkbox":field.type} required={field.required}
        accept={field.type==="file"?"application/pdf,image/png,image/jpeg":undefined}
        maxLength={field.type==="text"?Number(field.max??2000):undefined}
        minLength={field.type==="text"&&field.min!==undefined?Number(field.min):undefined}
        min={["date","number"].includes(field.type)?field.min:undefined}
        max={["date","number"].includes(field.type)?field.max:undefined} step={field.type==="number"?"any":undefined}/>
      </label>;
    })}
    <label className="welfare-consent"><input name="_consent" type="checkbox" required/> {p.consent}</label>
    <button disabled={busy}>{t("Submit application","விண்ணப்பத்தைச் சமர்ப்பி")}</button>
    <p role="status">{result?t("Application reference: ","விண்ணப்ப குறிப்பு: ")+"W-"+result:failure?t("Application not accepted. Check the fields, file limits and deadline before retrying.","விண்ணப்பம் ஏற்கப்படவில்லை. புலங்கள், கோப்புகள் மற்றும் காலக்கெடுவைச் சரிபார்க்கவும்."):""}</p>
  </form>;
}

export function PublicProgrammes({l,slug}:{l:number;slug?:string}) {
  const [rows,setRows]=useState<Programme[]>([]);
  const [loaded,setLoaded]=useState(false);
  const [poster,setPoster]=useState(false);
  const t:Translate=(en,ta)=>l?ta:en;
  useEffect(()=>{
    let active=true;
    void client?.rpc("isss_welfare_public",{page_slug:slug??null}).then(({data,error})=>{
      if(!active)return;
      setRows(!error&&Array.isArray(data)?data:[]);setLoaded(true);
    });
    return ()=>{active=false;};
  },[slug]);
  if(!loaded&&client)return <p role="status">{t("Loading programmes…","திட்டங்கள் ஏற்றப்படுகின்றன…")}</p>;
  return <section className="wrap">
    <h2>{t("Welfare and education programmes","நலன் மற்றும் கல்வித் திட்டங்கள்")}</h2>
    {!rows.length&&<p>{t("No published programme found.","வெளியிடப்பட்ட திட்டம் இல்லை.")}</p>}
    {rows.map(p=><div key={p.id}><ProgrammeCard p={p} l={l}/>
      {!slug?<a href={programmePath(p.slug)}>{t("Programme details","திட்ட விவரங்கள்")}</a>:<>
        <button type="button" onClick={()=>setPoster(!poster)} aria-expanded={poster}>{t("Download programme poster","திட்டச் சுவரொட்டியைப் பதிவிறக்கு")}</button>
        {poster&&<Promotion p={p} l={l} preview={false}/>}
        {p.accepting?<ApplicationForm p={p} l={l}/>:<p>{t("Applications are not open.","விண்ணப்பங்கள் திறக்கப்படவில்லை.")}</p>}
      </>}
    </div>)}
  </section>;
}

function ProgrammeEditor({item,l,save,busy}:{item?:Programme;l:number;busy:boolean;save:(data:object)=>void}) {
  const t:Translate=(en,ta)=>l?ta:en;
  const [fields,setFields]=useState<Field[]>(item?.fields??[]);
  const [logo,setLogo]=useState(item?.logo??"");
  const [uploading,setUploading]=useState(false);
  const [error,setError]=useState(false);
  const update=(i:number,data:Partial<Field>)=>setFields(fields.map((f,index)=>index===i?{...f,...data}:f));
  async function upload(file:File) {
    setUploading(true);setError(false);
    try {
      if(!["image/png","image/jpeg"].includes(file.type)||file.size>5242880||!file.size)throw new Error();
      const image=await createImageBitmap(file);image.close();
      const key=crypto.randomUUID()+(file.type==="image/png"?".png":".jpg");
      if((await client!.storage.from("isss-content").upload(key,file,{upsert:false})).error)throw new Error();
      setLogo(key);
    } catch {setError(true);} finally {setUploading(false);}
  }
  return <form className="trust-form" onSubmit={e=>{
    e.preventDefault();
    const v=new FormData(e.currentTarget);
    const opens=new Date(String(v.get("opens"))),deadline=new Date(String(v.get("deadline")));
    if(!Number.isFinite(+opens)||!Number.isFinite(+deadline)||deadline<=opens){setError(true);return;}
    save({...Object.fromEntries(v),slug:item?.slug??v.get("slug"),opens:opens.toISOString(),deadline:deadline.toISOString(),
      budget:Number(v.get("budget")),retention_days:Number(v.get("retention_days")),fields,logo,version:item?.version});
  }}>
    <h3>{t("Programme editor","திட்டத் திருத்தி")}</h3>
    <label>{t("URL slug","இணைய முகவரி")} <input name="slug" required readOnly={!!item} defaultValue={item?.slug} pattern="[a-z][a-z0-9\-]{0,59}"/></label>
    <label>{t("Name","பெயர்")} <input name="title" required maxLength={150} defaultValue={item?.title}/></label>
    <label>{t("Category","வகை")} <input name="category" list="welfare-categories" required maxLength={80} defaultValue={item?.category}/>
      <datalist id="welfare-categories">{categories.map(c=><option key={c[0]} value={c[l]}/>)}</datalist></label>
    <label>{t("Header","தலைப்பு வரி")} <input name="header" maxLength={120} defaultValue={item?.header}/></label>
    <label>{t("Logo","சின்னம்")} <input type="file" accept="image/png,image/jpeg" disabled={uploading} onChange={(e)=>{
      const file=e.target.files?.[0];e.target.value="";if(file)void upload(file);
    }}/></label>
    {logo&&<button type="button" onClick={()=>setLogo("")}>{t("Remove logo","சின்னத்தை நீக்கு")}</button>}
    {(["description","eligibility","instructions","consent"] as const).map((k,i)=><label key={k}>
      {[t("Description","விவரம்"),t("Eligibility","தகுதி"),t("Instructions","வழிமுறைகள்"),t("Consent and privacy notice","ஒப்புதல் மற்றும் தனியுரிமை")][i]}
      <textarea name={k} required={k!=="instructions"} maxLength={k==="consent"?2000:6000} defaultValue={item?.[k]??""}/>
    </label>)}
    <label>{t("Opens (local time)","திறப்பு (உள்ளூர் நேரம்)")} <input name="opens" type="datetime-local" required defaultValue={localInput(item?.opens??"")}/></label>
    <label>{t("Deadline (local time)","காலக்கெடு (உள்ளூர் நேரம்)")} <input name="deadline" type="datetime-local" required defaultValue={localInput(item?.deadline??"")}/></label>
    <label>{t("Private budget","தனிப்பட்ட வரவுசெலவு")} <input name="budget" type="number" step=".01" min="0" required defaultValue={item?.budget}/></label>
    <label>{t("Retention days after deadline","காலக்கெடுவுக்குப் பிறகு வைத்திருக்கும் நாட்கள்")} <input name="retention_days" type="number" min="30" max="3650" required defaultValue={item?.retention_days??90}/></label>
    <fieldset className="welfare-fields"><legend>{t("Application fields","விண்ணப்பப் புலங்கள்")}</legend>
      {fields.map((f,i)=><fieldset key={i}><legend>{t("Field","புலம்")} {i+1}</legend>
        <label>{t("Field key","புல அடையாளம்")} <input value={f.id} required pattern="[a-z][a-z0-9_]{0,39}" onChange={e=>update(i,{id:e.target.value})}/></label>
        <label>{t("Question","கேள்வி")} <input value={f.label} maxLength={120} required onChange={e=>update(i,{label:e.target.value})}/></label>
        <label>{t("Type","வகை")} <select value={f.type} onChange={e=>update(i,{type:e.target.value as FieldType,options:undefined,min:undefined,max:undefined})}>
          {Object.entries(types).map(([k,v])=><option value={k} key={k}>{v[l]}</option>)}</select></label>
        <label><input type="checkbox" checked={f.required} onChange={e=>update(i,{required:e.target.checked})}/> {t("Required","தேவையானது")}</label>
        {["select","multiple"].includes(f.type)&&<label>{t("Options (one per line)","விருப்பங்கள் (வரிக்கு ஒன்று)")}
          <textarea value={f.options?.join("\n")??""} required onChange={e=>update(i,{options:e.target.value.split("\n")})}/></label>}
        {["date","number","text"].includes(f.type)&&(["min","max"] as const).map(bound=><label key={bound}>
          {bound==="min"?t("Minimum","குறைந்தபட்சம்"):t("Maximum","அதிகபட்சம்")}
          <input type={f.type==="date"?"date":"number"} step={f.type==="text"?"1":"any"} value={f[bound]??""}
            onChange={e=>update(i,{[bound]:e.target.value===""?undefined:f.type==="date"?e.target.value:Number(e.target.value)})}/>
        </label>)}
        <button type="button" onClick={()=>setFields(fields.filter((_,index)=>index!==i))}>{t("Remove field","புலத்தை நீக்கு")}</button>
      </fieldset>)}
      <button type="button" disabled={fields.length>=24} onClick={()=>setFields([...fields,{id:"",label:"",type:"text",required:false}])}>{t("Add field","புலத்தைச் சேர்")}</button>
    </fieldset>
    {error&&<p role="alert">{t("Check the date range or choose a valid PNG/JPEG under 5 MB.","தேதிகளைச் சரிபார்க்கவும் அல்லது 5 MB க்குள் PNG/JPEG கோப்பைத் தேர்ந்தெடுக்கவும்.")}</p>}
    <button disabled={busy||uploading}>{t("Save versioned draft","வரைவைச் சேமி")}</button>
  </form>;
}
