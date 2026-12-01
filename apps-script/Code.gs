/** Jewellery store backend (Google Apps Script). Bound to the Google Sheet. See README. */
const S = {
  Products:['product_id','name','category','description','image_url','active','featured','created_at','badge'],
  Product_Images:['image_id','product_id','image_url','position'],
  Product_Variants:['variant_id','product_id','label','sku','price','cost','stock','min_stock','active'],
  Categories:['category_id','name'],
  Orders:['order_id','reference','client_key','created_at','customer_id','name','phone','email','address','region','method','subtotal','discount','delivery_fee','total','amount_paid','payment_status','order_status','delivery_status','notes','discount_code'],
  Order_Items:['item_id','order_id','variant_id','product_name','variant_label','qty','unit_price','unit_cost'],
  Customers:['customer_id','name','phone','email','address','created_at','notes'],
  Inventory_Movements:['movement_id','variant_id','type','qty','order_id','note','created_at'],
  Payments:['payment_id','order_id','type','amount','method','paid_at','reference','note','admin'],
  Order_History:['history_id','order_id','field','old_value','new_value','admin','created_at'],
  Discounts:['code','type','value','min_order','max_uses','used','starts','expires','active'],
  Featured_Stories:['story_id','eyebrow','title','description','image_url','image_alt','button_label','button_url','position','active','created_at'],
  Custom_Orders:['request_id','created_at','name','phone','email','type','material','colour','size','budget','description','status'],
  Expenses:['expense_id','date','category','description','amount','method','reference','notes'],
  Settings:['key','value'],
  Admin_Users:['email','salt','hash','role']
};
const STATUSES=['Pending','Confirmed','Processing','Ready for Dispatch','Dispatched','Delivered','Completed','Cancelled','Returned'];

function setup(){ // run once from the editor
  const ss=SpreadsheetApp.getActive();
  Object.keys(S).forEach(n=>{let s=ss.getSheetByName(n)||ss.insertSheet(n);
    if(s.getLastRow()===0){s.appendRow(S[n]);s.setFrozenRows(1);}
    const headers=s.getRange(1,1,1,Math.max(s.getLastColumn(),1)).getValues()[0];
    S[n].filter(k=>headers.indexOf(k)<0).forEach(k=>s.getRange(1,s.getLastColumn()+1).setValue(k));});
  if(sh('Settings').getLastRow()<2) [['business_name',''],['whatsapp_number',''],['delivery_fee_accra',''],['delivery_fee_other',''],['low_stock_default','3'],['christmas_mode','true']].forEach(r=>sh('Settings').appendRow(r));
  if(!Object.prototype.hasOwnProperty.call(settings(),'christmas_mode')) sh('Settings').appendRow(['christmas_mode','true']);
  if(sh('Featured_Stories').getLastRow()<2){
    [
      {eyebrow:'The everyday collection',title:'Little reminders of what matters',description:'Thoughtful, artisan-made jewellery with faith and meaning woven into every design.',image_url:'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1200&q=80',image_alt:'Delicate artisan necklace worn as an everyday piece',button_label:'Discover the collection',button_url:'#shop',position:1,active:true},
      {eyebrow:'Made to celebrate',title:'Colour, joy & a touch of grace',description:'Find a special gift or choose a bright new favourite to make your own.',image_url:'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=1200&q=80',image_alt:'A collection of elegant earrings and jewellery',button_label:'Shop new favourites',button_url:'#shop',position:2,active:true},
      {eyebrow:'Your idea, lovingly made',title:'A custom piece, just for you',description:'Dreaming of a unique colour, charm or combination? Let’s make something meaningful.',image_url:'https://images.unsplash.com/photo-1617038220319-276d3cfab638?auto=format&fit=crop&w=1200&q=80',image_alt:'Handcrafted gold-tone jewellery arranged together',button_label:'Create a custom piece',button_url:'#custom',position:3,active:true}
    ].forEach((story,index)=>add('Featured_Stories',Object.assign({story_id:uid('STORY'),created_at:now()},story)));
  }
  refreshDashboard();
}
function authorizeImageUploads(){DriveApp.getRootFolder().getName();}
function createAdmin(){ // edit the two values, run once, then delete them from the script
  const email='owner@example.com', password='CHANGE-ME-12chars+';
  const salt=Utilities.getUuid();
  add('Admin_Users',{email:email.toLowerCase(),salt:salt,hash:hash(salt,password),role:'owner'});
}
function resetAdminCredentials(){ // set new values, run once, then remove the password from the script
  const email='owner@example.com', password='CHANGE-ME-12chars+';
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||password.length<12)throw new Error('Enter a valid email and a password of at least 12 characters.');
  const sheet=sh('Admin_Users');
  if(!sheet)throw new Error('Run setup() first to create the Admin_Users sheet.');
  const lastRow=sheet.getLastRow();
  if(lastRow>1)sheet.getRange(2,1,lastRow-1,S.Admin_Users.length).clearContent();
  const salt=Utilities.getUuid();
  add('Admin_Users',{email:email.trim().toLowerCase(),salt:salt,hash:hash(salt,password),role:'owner'});
}
const sh=n=>SpreadsheetApp.getActive().getSheetByName(n);
function rows(n){const v=sh(n).getDataRange().getValues();const h=v.shift();return v.map((r,i)=>{const o={_row:i+2};h.forEach((k,j)=>o[k]=r[j]);return o;});}
function add(n,o){sh(n).appendRow(S[n].map(k=>o[k]===undefined?'':o[k]));}
function setCell(n,row,col,val){
  const sheet=sh(n),headers=sheet.getRange(1,1,1,sheet.getLastColumn()).getValues()[0],index=headers.indexOf(col);
  if(index<0)throw new Error('Missing column '+col+' in '+n);
  sheet.getRange(row,index+1).setValue(val);
}
const uid=p=>p+'-'+Utilities.getUuid().slice(0,8).toUpperCase();
const now=()=>new Date().toISOString();
function hash(salt,pw){return Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,salt+pw).map(b=>('0'+(b&255).toString(16)).slice(-2)).join('');}
function settings(){const o={};rows('Settings').forEach(r=>o[r.key]=r.value);return o;}
function christmasModeEnabled(currentSettings){
  const values=currentSettings||settings();
  if(!Object.prototype.hasOwnProperty.call(values,'christmas_mode'))return true;
  const value=values.christmas_mode;
  return value===true||String(value).toLowerCase()==='true';
}
function setChristmasMode(d){
  if(typeof d.enabled!=='boolean')return fail('Choose whether to enable or disable the Christmas theme.');
  const setting=rows('Settings').find(r=>r.key==='christmas_mode');
  if(setting)setCell('Settings',setting._row,'value',String(d.enabled));
  else sh('Settings').appendRow(['christmas_mode',String(d.enabled)]);
  return {ok:true,enabled:d.enabled};
}
const out=o=>ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const fail=m=>({ok:false,error:m});
const digits=p=>String(p).replace(/[^\d+]/g,'');

function doGet(){
  const st=settings(), vs=rows('Product_Variants').filter(v=>v.active===true||v.active==='TRUE'), imageRows=rows('Product_Images');
  const products=rows('Products').filter(p=>p.active===true||p.active==='TRUE').map(p=>({
    id:p.product_id,name:p.name,category:p.category,description:p.description,image:p.image_url,badge:p.badge||'',featured:p.featured===true,
    images:[p.image_url,...imageRows.filter(i=>i.product_id===p.product_id).sort((a,b)=>(+a.position||0)-(+b.position||0)).map(i=>i.image_url)].filter(Boolean),
    variants:vs.filter(v=>v.product_id===p.product_id).map(v=>({id:v.variant_id,label:v.label,sku:v.sku,price:+v.price,inStock:+v.stock>0,stock:Math.min(+v.stock,10)}))}));
  const categories=Array.from(new Set(rows('Categories').map(c=>String(c.name||'').trim()).concat(products.map(p=>String(p.category||'').trim())).filter(Boolean)));
  const stories=rows('Featured_Stories').filter(s=>s.active===true||s.active==='TRUE').map(s=>({
    id:s.story_id,eyebrow:s.eyebrow,title:s.title,description:s.description,image:s.image_url,imageAlt:s.image_alt,
    buttonLabel:s.button_label,buttonUrl:s.button_url,position:Number(s.position)||0
  })).sort((a,b)=>a.position-b.position);
  return out({ok:true,products:products,categories:categories,stories:stories,
    settings:{business_name:st.business_name,whatsapp_number:st.whatsapp_number,delivery_fee_accra:Number(st.delivery_fee_accra)||0,delivery_fee_other:Number(st.delivery_fee_other)||0,christmas_mode:christmasModeEnabled(st)}});
}

function doPost(e){
  let d; try{d=JSON.parse(e.postData.contents);}catch(x){return out(fail('Bad request'));}
  try{
    if(d.action==='login') return out(login(d));
    if(d.action==='placeOrder') return out(refreshDashboardAfterWrite(locked(()=>placeOrder(d))));
    if(d.action==='customRequest') return out(refreshDashboardAfterWrite(customRequest(d)));
    if(String(d.action).indexOf('admin')===0){
      const cache=CacheService.getScriptCache();let identity;
      try{identity=JSON.parse(cache.get('t:'+d.token)||'null');}catch(err){identity=null;}
      if(!identity||!identity.email||!identity.salt)return out({ok:false,error:'Session expired. Please sign in again.',auth:false});
      const who=identity.email,user=rows('Admin_Users').find(r=>r.email===who);
      if(!user||user.salt!==identity.salt){cache.remove('t:'+d.token);return out({ok:false,error:'Session expired. Please sign in again.',auth:false});}
      const fn={adminOrders:adminOrders,adminSummary:adminSummary,adminSetStatus:d=>locked(()=>setStatus(d,who)),
        adminPayment:d=>locked(()=>recordPayment(d,who)),adminAddExpense:addExpense,adminExpenses:()=>({ok:true,expenses:rows('Expenses').reverse().slice(0,200)}),
        adminDashboard:adminDashboard,adminCustomers:adminCustomers,adminCustomOrders:adminCustomOrders,
        adminSetCustomStatus:d=>locked(()=>setCustomStatus(d,who)),
        adminManualOrder:d=>locked(()=>manualOrder(d,who)),
        adminAccount:()=>({ok:true,email:who}),
        adminChristmasSettings:()=>({ok:true,enabled:christmasModeEnabled()}),
        adminSetChristmasMode:d=>locked(()=>setChristmasMode(d)),
        adminChangeCredentials:d=>locked(()=>changeCredentials(d,who,d.token)),
        adminProducts:adminProducts,adminCreateProduct:adminCreateProduct,adminUpdateProduct:adminUpdateProduct,
        adminSetProductActive:adminSetProductActive,
        adminUpdateVariants:adminUpdateVariants,adminUploadImage:adminUploadImage,
        adminSaveProductGallery:d=>locked(()=>adminSaveProductGallery(d)),
        adminDiscounts:adminDiscounts,adminSaveDiscount:d=>locked(()=>adminSaveDiscount(d)),
        adminSetDiscountActive:d=>locked(()=>adminSetDiscountActive(d)),
        adminFeaturedStories:adminFeaturedStories,adminSaveFeaturedStory:d=>locked(()=>adminSaveFeaturedStory(d)),
        adminSetFeaturedStoryActive:d=>locked(()=>adminSetFeaturedStoryActive(d))}[d.action];
      const result=fn?fn(d):fail('Unknown action');
      return out(result.ok&&['adminSetStatus','adminPayment','adminAddExpense','adminManualOrder','adminCreateProduct','adminUpdateProduct','adminSetProductActive','adminUpdateVariants','adminSaveProductGallery','adminSetDiscountActive','adminSaveDiscount','adminSetCustomStatus'].indexOf(d.action)>=0?refreshDashboardAfterWrite(result):result);
    }
    return out(fail('Unknown action'));
  }catch(err){console.error(err);return out(fail('Server error'));}
}
function locked(fn){const l=LockService.getScriptLock();l.waitLock(20000);try{return fn();}finally{l.releaseLock();}}

function login(d){
  const c=CacheService.getScriptCache(), k='a:'+String(d.email).toLowerCase(), n=+(c.get(k)||0);
  if(n>=5) return fail('Too many attempts. Try again in 15 minutes.');
  const u=rows('Admin_Users').find(r=>r.email===String(d.email).toLowerCase());
  if(!u||hash(u.salt,String(d.password))!==u.hash){c.put(k,String(n+1),900);return fail('Wrong email or password');}
  const t=Utilities.getUuid()+Utilities.getUuid(); c.put('t:'+t,JSON.stringify({email:u.email,salt:u.salt}),21600); return {ok:true,token:t};
}
function changeCredentials(d,who,oldToken){
  const user=rows('Admin_Users').find(r=>r.email===who);
  if(!user)return {ok:false,auth:false,error:'Admin account not found. Please sign in again.'};
  if(hash(user.salt,String(d.currentPassword||''))!==user.hash)return fail('Current password is incorrect');
  const email=String(d.email||'').trim().toLowerCase(),password=String(d.newPassword||'');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)||email.length>254)return fail('Enter a valid email address');
  if(rows('Admin_Users').some(r=>r.email===email&&r.email!==who))return fail('That email is already used by another admin');
  if(password&&password.length<12)return fail('New password must be at least 12 characters');
  const salt=password?Utilities.getUuid():user.salt;
  setCell('Admin_Users',user._row,'email',email);
  if(password){setCell('Admin_Users',user._row,'salt',salt);setCell('Admin_Users',user._row,'hash',hash(salt,password));}
  const token=Utilities.getUuid()+Utilities.getUuid(),cache=CacheService.getScriptCache();
  cache.remove('t:'+oldToken);cache.put('t:'+token,JSON.stringify({email:email,salt:salt}),21600);
  return {ok:true,email:email,token:token};
}

function placeOrder(d){
  const old=rows('Orders').find(o=>o.client_key&&o.client_key===d.clientKey);
  if(old) return {ok:true,reference:old.reference,total:+old.total,duplicate:true};
  const name=String(d.name||'').trim(), phone=digits(d.phone||''), email=String(d.email||'').trim(), method=d.method;
  if(name.length<2) return fail('Enter your name'); if(!/^\+?\d{9,15}$/.test(phone)) return fail('Enter a valid phone number');
  if(email&&!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail('Enter a valid email');
  if(['delivery','pickup'].indexOf(method)<0) return fail('Choose delivery or pickup');
  if(method==='delivery'&&(!d.address||!d.region)) return fail('Delivery address and region are required');
  if(!Array.isArray(d.items)||!d.items.length||d.items.length>30) return fail('Your cart is empty');
  const vs=rows('Product_Variants'), ps=rows('Products'), quantities={}, lines=[]; let subtotal=0;
  for(const it of d.items){
    const v=vs.find(x=>x.variant_id===it.variantId), q=Math.floor(+it.qty);
    if(!v||!(v.active===true||v.active==='TRUE')||!(q>=1&&q<=20)) return fail('An item in your cart is no longer available');
    quantities[v.variant_id]=(quantities[v.variant_id]||0)+q;
    if(quantities[v.variant_id]>20)return fail('Choose 20 or fewer of each option');
  }
  for(const variantId in quantities){
    const v=vs.find(x=>x.variant_id===variantId),p=ps.find(x=>x.product_id===v.product_id),q=quantities[variantId];
    if(+v.stock<q)return fail(p.name+' ('+v.label+') has only '+v.stock+' left');
    lines.push({v:v,p:p,q:q});subtotal+=q*+v.price;
  }
  let discount=0, code=String(d.discountCode||'').trim().toUpperCase(), dr=null;
  if(code){dr=rows('Discounts').find(x=>String(x.code).toUpperCase()===code);const t=new Date();
    if(!dr||!(dr.active===true||dr.active==='TRUE')||(dr.starts&&new Date(dr.starts)>t)||(dr.expires&&new Date(dr.expires)<t)||(dr.max_uses&&+dr.used>=+dr.max_uses)||subtotal<(+dr.min_order||0)) return fail('That discount code is not valid');
    discount=Math.min(subtotal,dr.type==='percent'?Math.round(subtotal*dr.value)/100:+dr.value);}
  const st=settings(), fee=method==='pickup'?0:(String(d.region).toLowerCase().indexOf('accra')>=0?Number(st.delivery_fee_accra)||0:Number(st.delivery_fee_other)||0);
  const total=subtotal-discount+fee, orderId=uid('ORD'), ref='JW-'+Utilities.formatDate(new Date(),'Africa/Accra','yyMMdd')+'-'+Math.floor(1000+Math.random()*9000);
  const cust=rows('Customers').find(c=>digits(c.phone)===phone); const cid=cust?cust.customer_id:uid('CUS');
  if(!cust) add('Customers',{customer_id:cid,name:name,phone:"'"+phone,email:email,address:d.address||'',created_at:now()});
  add('Orders',{order_id:orderId,reference:ref,client_key:d.clientKey||'',created_at:now(),customer_id:cid,name:name,phone:"'"+phone,email:email,address:d.address||'',region:d.region||'',method:method,
    subtotal:subtotal,discount:discount,delivery_fee:fee,total:total,amount_paid:0,payment_status:'Unpaid',order_status:'Pending',delivery_status:'Not dispatched',notes:String(d.notes||'').slice(0,500),discount_code:dr?code:''});
  lines.forEach(l=>{
    add('Order_Items',{item_id:uid('ITM'),order_id:orderId,variant_id:l.v.variant_id,product_name:l.p.name,variant_label:l.v.label,qty:l.q,unit_price:+l.v.price,unit_cost:+l.v.cost||0});
    setCell('Product_Variants',l.v._row,'stock',+l.v.stock-l.q);
    add('Inventory_Movements',{movement_id:uid('MOV'),variant_id:l.v.variant_id,type:'sold',qty:-l.q,order_id:orderId,created_at:now()});});
  if(dr) setCell('Discounts',dr._row,'used',(+dr.used||0)+1);
  add('Order_History',{history_id:uid('HIS'),order_id:orderId,field:'order_status',old_value:'',new_value:'Pending',admin:d.createdBy||'customer',created_at:now()});
  return {ok:true,reference:ref,total:total};
}
function manualOrder(d,who){
  const notes=String(d.notes||'').trim();
  return placeOrder(Object.assign({},d,{clientKey:'MANUAL-'+uid('KEY'),createdBy:who,notes:('WhatsApp order, recorded by '+who+(notes?': '+notes:'')).slice(0,500)}));
}

function customRequest(d){
  const f=['name','phone','email','type','material','colour','size','budget','description'], o={request_id:uid('REQ'),created_at:now(),status:'New'};
  f.forEach(k=>o[k]=String(d[k]||'').slice(0,1000));
  if(o.name.length<2||!/^\+?\d{9,15}$/.test(digits(o.phone))||o.description.length<5) return fail('Please fill in your name, phone and idea');
  o.phone="'"+digits(o.phone); add('Custom_Orders',o); return {ok:true};
}

function adminOrders(){
  const items=rows('Order_Items'), os=rows('Orders').reverse().slice(0,200);
  return {ok:true,statuses:STATUSES,orders:os.map(o=>Object.assign({},o,{items:items.filter(i=>i.order_id===o.order_id)}))};
}
function adminCustomers(){
  const live=rows('Orders').filter(o=>!['Cancelled','Returned'].includes(String(o.order_status)));
  const byCustomer={};
  live.forEach(o=>{
    const key=String(o.customer_id||o.phone||o.email||o.name);
    if(!byCustomer[key])byCustomer[key]={orders:0,spent:0,lastOrder:'',lastOrderTime:0};
    byCustomer[key].orders++;
    byCustomer[key].spent+=Number(o.total)||0;
    const time=new Date(o.created_at).getTime();
    if(time>byCustomer[key].lastOrderTime){byCustomer[key].lastOrderTime=time;byCustomer[key].lastOrder=isNaN(time)?'':new Date(time).toISOString();}
  });
  return {ok:true,customers:rows('Customers').map(c=>Object.assign({},c,byCustomer[String(c.customer_id)]||{orders:0,spent:0,lastOrder:''})).reverse().slice(0,500)};
}
function adminCustomOrders(){
  return {ok:true,statuses:['New','Contacted','Quoted','In Progress','Completed','Closed'],
    requests:rows('Custom_Orders').reverse().slice(0,300)};
}
function setCustomStatus(d,who){
  const request=rows('Custom_Orders').find(r=>r.request_id===d.requestId);
  const statuses=['New','Contacted','Quoted','In Progress','Completed','Closed'];
  if(!request)return fail('Custom request not found');
  if(statuses.indexOf(d.status)<0)return fail('Invalid custom request status');
  setCell('Custom_Orders',request._row,'status',d.status);
  return {ok:true};
}
function adminDashboard(d){
  d=d||{};
  const summary=adminSummary(d), tz=Session.getScriptTimeZone();
  const today=new Date(), from=d.from?new Date(d.from+'T00:00:00'):new Date(today.getFullYear(),today.getMonth(),today.getDate()-6);
  const to=d.to?new Date(d.to+'T00:00:00'):today;
  const days=Math.floor((to-from)/86400000)+1;
  if(isNaN(from.getTime())||isNaN(to.getTime())||days<1||days>31)return fail('Choose a valid date range of 31 days or less.');
  const series={};
  for(let offset=0;offset<days;offset++){
    const date=new Date(from.getFullYear(),from.getMonth(),from.getDate()+offset);
    const key=Utilities.formatDate(date,tz,'yyyy-MM-dd');
    series[key]={date:key,sales:0,received:0,expenses:0,orders:0};
  }
  const orders=rows('Orders'), live=orders.filter(o=>!['Cancelled','Returned'].includes(String(o.order_status)));
  live.forEach(o=>{
    const date=new Date(o.created_at);
    if(isNaN(date.getTime()))return;
    const key=Utilities.formatDate(date,tz,'yyyy-MM-dd');
    if(series[key]){series[key].sales+=Number(o.total)||0;series[key].received+=Number(o.amount_paid)||0;series[key].orders++;}
  });
  rows('Expenses').forEach(e=>{
    const key=String(e.date||'').slice(0,10);
    if(series[key])series[key].expenses+=Number(e.amount)||0;
  });
  const liveIds={};live.forEach(o=>{
    const date=new Date(o.created_at),key=isNaN(date.getTime())?'':Utilities.formatDate(date,tz,'yyyy-MM-dd');
    if(series[key])liveIds[o.order_id]=true;
  });
  const top={};
  rows('Order_Items').filter(i=>liveIds[i.order_id]).forEach(i=>{
    const name=String(i.product_name||'Unnamed product');
    top[name]=(top[name]||0)+(Number(i.qty)||0);
  });
  const products=rows('Products'), variants=rows('Product_Variants');
  const names={};products.forEach(p=>names[p.product_id]=p.name);
  const lowStock=variants.filter(v=>(v.active===true||v.active==='TRUE')&&Number(v.stock)<=Number(v.min_stock||0))
    .map(v=>({product:names[v.product_id]||'Product',variant:v.label||'',stock:Number(v.stock)||0,minStock:Number(v.min_stock)||0}));
  const requests=rows('Custom_Orders');
  return {ok:true,summary:summary,series:Object.keys(series).map(k=>series[k]),customers:rows('Customers').length,
    products:products.filter(p=>p.active===true||p.active==='TRUE').length,
    openRequests:requests.filter(r=>!['Completed','Closed','Cancelled'].includes(String(r.status))).length,
    topProducts:Object.keys(top).map(name=>({name:name,quantity:top[name]})).sort((a,b)=>b.quantity-a.quantity).slice(0,5),
    lowStockCount:lowStock.length,lowStock:lowStock.slice(0,8),recentOrders:orders.slice(-6).reverse()};
}
function adminProducts(){
  const variants=rows('Product_Variants'),imageRows=rows('Product_Images');
  return {ok:true,products:rows('Products').map(p=>({id:p.product_id,name:p.name,category:p.category||'',description:p.description||'',badge:p.badge||'',image:p.image_url||'',images:[p.image_url,...imageRows.filter(i=>i.product_id===p.product_id).sort((a,b)=>(+a.position||0)-(+b.position||0)).map(i=>i.image_url)].filter(Boolean),imageIds:['primary',...imageRows.filter(i=>i.product_id===p.product_id).sort((a,b)=>(+a.position||0)-(+b.position||0)).map(i=>i.image_id)],active:p.active===true||p.active==='TRUE',featured:p.featured===true||p.featured==='TRUE',
    variants:variants.filter(v=>v.product_id===p.product_id).map(v=>({id:v.variant_id,label:v.label||'',sku:v.sku||'',price:v.price,cost:v.cost,stock:v.stock,minStock:v.min_stock,active:v.active===true||v.active==='TRUE'}))})).sort((a,b)=>String(a.name).localeCompare(String(b.name)))};
}
function adminSaveProductGallery(d){
  const p=rows('Products').find(x=>x.product_id===d.productId);
  if(!p)return fail('Product not found');
  if(!Array.isArray(d.images)||d.images.length>8)return fail('A product can have up to 8 photos');
  const current=productImageRows(p.product_id),byId={'primary':p.image_url};
  current.forEach(image=>byId[image.image_id]=image.image_url);
  const seen={},ordered=[];let totalDataLength=0;
  for(const image of d.images){
    if(!image||typeof image!=='object')return fail('Invalid product photo data');
    if(image.data){
      totalDataLength+=String(image.data).length;
      if(!['image/jpeg','image/png','image/webp','image/gif'].includes(String(image.mimeType||'').toLowerCase()))return fail('Choose a JPG, PNG, WebP or GIF image');
      if(totalDataLength>8*1024*1024)return fail('Product photo uploads must total 6 MB or less');
    }else{
      const id=String(image.id||'');
      if(!Object.prototype.hasOwnProperty.call(byId,id)||seen[id])return fail('A photo changed. Reload the product and try again.');
      seen[id]=true;
    }
  }
  for(const image of d.images){
    if(image.data){
      const uploaded=saveProductImage(image.fileName,image.mimeType,image.data);
      if(!uploaded.ok)return uploaded;
      ordered.push({id:uid('IMG'),url:uploaded.image});
    }else{
      const id=String(image.id||'');
      ordered.push({id:id,url:byId[id]});
    }
  }
  const sheet=sh('Product_Images');
  current.slice().reverse().forEach(image=>sheet.deleteRow(image._row));
  setCell('Products',p._row,'image_url',ordered.length?ordered[0].url:'');
  ordered.slice(1).forEach((image,index)=>add('Product_Images',{image_id:image.id==='primary'?uid('IMG'):image.id,product_id:p.product_id,image_url:image.url,position:index+1}));
  return {ok:true,images:ordered.map(image=>image.url)};
}
function adminUpdateProduct(d){
  const p=rows('Products').find(x=>x.product_id===d.productId);
  if(!p)return fail('Product not found');
  const name=String(d.name===undefined?p.name:d.name||'').trim(),description=String(d.description===undefined?p.description:d.description||'').trim();
  const category=String(d.category===undefined?p.category:d.category||'').trim(),badge=String(d.badge===undefined?p.badge:d.badge||'').trim();
  let image=String(d.imageUrl===undefined?p.image_url:d.imageUrl||'').trim();
  if(!name||name.length>150)return fail('Product name is required and must be 150 characters or fewer');
  if(description.length>2000)return fail('Description must be 2000 characters or fewer');
  if(category.length>100)return fail('Category must be 100 characters or fewer');
  if(['','New','Limited Edition','Sale','Sold out'].indexOf(badge)<0)return fail('Choose a valid product badge');
  if(image.length>2000||image&&!/^https?:\/\/\S+$/i.test(image))return fail('Enter a valid http or https image URL');
  if(d.imageData){const uploaded=saveProductImage(d.fileName,d.mimeType,d.imageData);if(!uploaded.ok)return uploaded;image=uploaded.image;}
  setCell('Products',p._row,'name',name);
  setCell('Products',p._row,'category',category);
  setCell('Products',p._row,'description',description);
  setCell('Products',p._row,'badge',badge);
  setCell('Products',p._row,'image_url',image);
  setCell('Products',p._row,'active',d.active===undefined?p.active:d.active===true);
  setCell('Products',p._row,'featured',d.featured===undefined?p.featured:d.featured===true);
  return {ok:true};
}
function adminSetProductActive(d){
  const p=rows('Products').find(x=>x.product_id===d.productId);
  if(!p)return fail('Product not found');
  if(typeof d.active!=='boolean')return fail('Choose whether the product should be visible');
  setCell('Products',p._row,'active',d.active);
  return {ok:true,active:d.active};
}
function adminFeaturedStories(){
  return {ok:true,stories:rows('Featured_Stories').map(s=>({
    id:s.story_id,eyebrow:String(s.eyebrow||''),title:String(s.title||''),description:String(s.description||''),
    image:String(s.image_url||''),imageAlt:String(s.image_alt||''),buttonLabel:String(s.button_label||''),
    buttonUrl:String(s.button_url||''),position:Number(s.position)||0,active:s.active===true||s.active==='TRUE'
  })).sort((a,b)=>a.position-b.position||a.title.localeCompare(b.title))};
}
function adminSaveFeaturedStory(d){
  const id=String(d.storyId||'').trim(),current=id?rows('Featured_Stories').find(s=>s.story_id===id):null;
  if(id&&!current)return fail('Featured story not found. Reload and try again.');
  if(!current&&rows('Featured_Stories').length>=20)return fail('You can save up to 20 featured stories.');
  const imageData=String(d.imageData||'');
  const story={
    eyebrow:String(d.eyebrow||'').trim(),title:String(d.title||'').trim(),description:String(d.description||'').trim(),
    image:String(d.image||'').trim(),imageAlt:String(d.imageAlt||'').trim(),
    buttonLabel:String(d.buttonLabel||'').trim(),buttonUrl:String(d.buttonUrl||'').trim(),
    position:Number(d.position),active:d.active===true
  };
  if(!story.eyebrow||story.eyebrow.length>80)return fail('Add a short label of 80 characters or fewer.');
  if(!story.title||story.title.length>120)return fail('Add a headline of 120 characters or fewer.');
  if(!story.description||story.description.length>500)return fail('Add a description of 500 characters or fewer.');
  if((!story.image&&!imageData)||(story.image&&(!/^https:\/\/\S+$/i.test(story.image)||story.image.length>2000)))return fail('Upload an image or use a valid HTTPS image URL.');
  if(story.imageAlt.length>200)return fail('Image description must be 200 characters or fewer.');
  if(!story.buttonLabel||story.buttonLabel.length>50)return fail('Add a button label of 50 characters or fewer.');
  if(story.buttonUrl.length>500||!(/^(https:\/\/\S+|\/(?!\/)[^\s]*|#[A-Za-z0-9_-]+)$/i).test(story.buttonUrl))return fail('Use an HTTPS link or a site path such as #shop.');
  if(!Number.isInteger(story.position)||story.position<1||story.position>20)return fail('Display order must be a whole number from 1 to 20.');
  if(imageData){
    const uploaded=saveProductImage(d.fileName,d.mimeType,imageData);
    if(!uploaded.ok)return uploaded;
    story.image=uploaded.image;
  }
  if(current){
    const values={eyebrow:story.eyebrow,title:story.title,description:story.description,image_url:story.image,image_alt:story.imageAlt,button_label:story.buttonLabel,button_url:story.buttonUrl,position:story.position,active:story.active};
    Object.keys(values).forEach(key=>setCell('Featured_Stories',current._row,key,values[key]));
    return {ok:true,id:id};
  }
  const newId=uid('STORY');
  add('Featured_Stories',{story_id:newId,eyebrow:story.eyebrow,title:story.title,description:story.description,image_url:story.image,image_alt:story.imageAlt,button_label:story.buttonLabel,button_url:story.buttonUrl,position:story.position,active:story.active,created_at:now()});
  return {ok:true,id:newId};
}
function adminSetFeaturedStoryActive(d){
  const story=rows('Featured_Stories').find(s=>s.story_id===d.storyId);
  if(!story)return fail('Featured story not found. Reload and try again.');
  if(typeof d.active!=='boolean')return fail('Choose whether the story should be visible.');
  setCell('Featured_Stories',story._row,'active',d.active);
  return {ok:true,active:d.active};
}
function catalogVariants(input){
  if(!Array.isArray(input)||!input.length||input.length>30)return {error:'Add between 1 and 30 price/stock options'};
  const variants=[],ids={};
  for(const item of input){
    const id=String(item.id||'').trim(),label=String(item.label||'').trim(),sku=String(item.sku||'').trim();
    const price=Number(item.price),cost=Number(item.cost||0),stock=Number(item.stock),minStock=Number(item.minStock||0);
    if(label.length<1||label.length>100)return {error:'Each option needs a name, such as One size or Gold'};
    if(!Number.isFinite(price)||price<=0)return {error:'Each option needs a price greater than 0'};
    if(!Number.isFinite(cost)||cost<0)return {error:'Cost cannot be negative'};
    if(!Number.isInteger(stock)||stock<0||!Number.isInteger(minStock)||minStock<0)return {error:'Stock and low-stock threshold must be whole numbers of 0 or more'};
    if(sku.length>100)return {error:'SKU must be 100 characters or fewer'};
    if(id){if(ids[id])return {error:'The same product option was included more than once'};ids[id]=true;}
    variants.push({id:id,label:label,sku:sku,price:price,cost:cost,stock:stock,minStock:minStock,active:item.active!==false});
  }
  return {variants:variants};
}
function adminCreateProduct(d){
  const name=String(d.name||'').trim(),category=String(d.category||'').trim(),description=String(d.description||'').trim();
  const badge=String(d.badge||'').trim(),imageUrl=String(d.imageUrl||'').trim(),prepared=catalogVariants(d.variants);
  if(!name||name.length>150)return fail('Product name is required and must be 150 characters or fewer');
  if(category.length>100)return fail('Category must be 100 characters or fewer');
  if(description.length>2000)return fail('Description must be 2000 characters or fewer');
  if(['','New','Limited Edition','Sale','Sold out'].indexOf(badge)<0)return fail('Choose a valid product badge');
  if(imageUrl.length>2000||imageUrl&&!/^https?:\/\/\S+$/i.test(imageUrl))return fail('Enter a valid http or https image URL');
  if(prepared.error)return fail(prepared.error);
  let image=imageUrl;
  if(d.imageData){const uploaded=saveProductImage(d.fileName,d.mimeType,d.imageData);if(!uploaded.ok)return uploaded;image=uploaded.image;}
  const productId=uid('PRD');
  add('Products',{product_id:productId,name:name,category:category,description:description,image_url:image,active:d.active!==false,featured:d.featured===true,created_at:now(),badge:badge});
  prepared.variants.forEach(v=>add('Product_Variants',{variant_id:uid('VAR'),product_id:productId,label:v.label,sku:v.sku,price:v.price,cost:v.cost,stock:v.stock,min_stock:v.minStock,active:v.active}));
  return {ok:true,productId:productId};
}
function adminUpdateVariants(d){
  const p=rows('Products').find(x=>x.product_id===d.productId);
  if(!p)return fail('Product not found');
  const prepared=catalogVariants(d.variants);
  if(prepared.error)return fail(prepared.error);
  const existing=rows('Product_Variants').filter(v=>v.product_id===p.product_id),byId={};
  existing.forEach(v=>byId[v.variant_id]=v);
  for(const v of prepared.variants)if(v.id&&!byId[v.id])return fail('A product option was not found. Reload and try again.');
  prepared.variants.forEach(v=>{
    const values={label:v.label,sku:v.sku,price:v.price,cost:v.cost,stock:v.stock,min_stock:v.minStock,active:v.active};
    if(v.id){const current=byId[v.id];Object.keys(values).forEach(key=>setCell('Product_Variants',current._row,key,values[key]));}
    else add('Product_Variants',{variant_id:uid('VAR'),product_id:p.product_id,...values});
  });
  return {ok:true};
}
function adminUploadImage(d){
  const p=rows('Products').find(x=>x.product_id===d.productId);
  if(!p)return fail('Product not found');
  const uploaded=saveProductImage(d.fileName,d.mimeType,d.data);
  if(!uploaded.ok)return uploaded;
  setCell('Products',p._row,'image_url',uploaded.image);
  return uploaded;
}
function productImageRows(productId){return rows('Product_Images').filter(i=>i.product_id===productId).sort((a,b)=>(+a.position||0)-(+b.position||0));}
function adminDiscounts(){
  return {ok:true,discounts:rows('Discounts').map(d=>({code:String(d.code||''),type:d.type,value:Number(d.value)||0,minOrder:Number(d.min_order)||0,maxUses:Number(d.max_uses)||0,used:Number(d.used)||0,starts:formatDiscountDate(d.starts),expires:formatDiscountDate(d.expires),active:d.active===true||d.active==='TRUE'})).sort((a,b)=>a.code.localeCompare(b.code))};
}
function formatDiscountDate(value){
  if(!value)return '';
  const date=value instanceof Date?value:new Date(value);
  return isNaN(date.getTime())?String(value).slice(0,10):Utilities.formatDate(date,Session.getScriptTimeZone(),'yyyy-MM-dd');
}
function adminSaveDiscount(d){
  const original=String(d.originalCode||'').trim().toUpperCase(),code=String(d.code||'').trim().toUpperCase();
  const type=String(d.type||''),value=Number(d.value),minOrder=Number(d.minOrder||0),maxUses=Number(d.maxUses||0);
  const starts=String(d.starts||''),expires=String(d.expires||'');
  if(!/^[A-Z0-9_-]{3,40}$/.test(code))return fail('Use 3–40 letters, numbers, hyphens or underscores for the code');
  if(['percent','fixed'].indexOf(type)<0)return fail('Choose a percentage or fixed-amount discount');
  if(!Number.isFinite(value)||value<=0||(type==='percent'&&value>100))return fail(type==='percent'?'Percentage must be greater than 0 and no more than 100':'Discount amount must be greater than 0');
  if(!Number.isFinite(minOrder)||minOrder<0)return fail('Minimum order cannot be negative');
  if(!Number.isInteger(maxUses)||maxUses<0)return fail('Maximum uses must be 0 (unlimited) or a whole number');
  const parseDate=(s,endOfDay)=>{if(!s)return null;const date=new Date(s+(endOfDay?'T23:59:59':'T00:00:00'));return isNaN(date.getTime())?null:date;};
  const startDate=parseDate(starts,false),endDate=parseDate(expires,true);
  if(starts&&!startDate||expires&&!endDate)return fail('Enter valid promotion dates');
  if(startDate&&endDate&&startDate>endDate)return fail('The end date must be on or after the start date');
  const all=rows('Discounts'),current=original?all.find(x=>String(x.code).toUpperCase()===original):null;
  if(original&&!current)return fail('Promotion not found. Reload and try again.');
  if(all.some(x=>String(x.code).toUpperCase()===code&&x!==current))return fail('That discount code already exists');
  const values={code:code,type:type,value:value,min_order:minOrder,max_uses:maxUses,used:current?Number(current.used)||0:0,starts:startDate||'',expires:endDate||'',active:d.active===true};
  if(current)Object.keys(values).forEach(key=>setCell('Discounts',current._row,key,values[key]));
  else add('Discounts',values);
  return {ok:true,code:code};
}
function adminSetDiscountActive(d){
  const code=String(d.code||'').trim().toUpperCase(),discount=rows('Discounts').find(x=>String(x.code).toUpperCase()===code);
  if(!discount)return fail('Promotion not found. Reload and try again.');
  if(typeof d.active!=='boolean')return fail('Choose whether the promotion should be active');
  setCell('Discounts',discount._row,'active',d.active);
  return {ok:true,active:d.active};
}
function saveProductImage(fileName,mimeType,data){
  const mime=String(mimeType||'').toLowerCase();data=String(data||'');
  if(['image/jpeg','image/png','image/webp','image/gif'].indexOf(mime)<0)return fail('Choose a JPG, PNG, WebP or GIF image');
  if(!data||data.length>Math.ceil(5*1024*1024*4/3))return fail('Image must be 5 MB or smaller');
  try{
    const safeName=String(fileName||'product-image').replace(/[^\w.-]/g,'_').slice(0,100)||'product-image';
    const file=DriveApp.createFile(Utilities.newBlob(Utilities.base64Decode(data),mime,safeName));
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
    const image='https://drive.google.com/uc?export=view&id='+file.getId();
    return {ok:true,image:image};
  }catch(err){
    console.error('Product image upload failed: '+err);
    return fail('Image upload failed. Check Drive authorization and available storage, then try again.');
  }
}
function log(orderId,field,a,b,who){add('Order_History',{history_id:uid('HIS'),order_id:orderId,field:field,old_value:a,new_value:b,admin:who,created_at:now()});}
function setStatus(d,who){
  const o=rows('Orders').find(x=>x.order_id===d.orderId); if(!o) return fail('Order not found');
  if(STATUSES.indexOf(d.status)<0) return fail('Invalid status'); if(o.order_status===d.status) return {ok:true};
  if(o.order_status==='Cancelled') return fail('Cancelled orders cannot be reopened. Create a new order.');
  if(d.status==='Cancelled'){
    const vs=rows('Product_Variants');
    rows('Order_Items').filter(i=>i.order_id===o.order_id).forEach(i=>{const v=vs.find(x=>x.variant_id===i.variant_id);
      if(v){setCell('Product_Variants',v._row,'stock',+v.stock+ +i.qty);add('Inventory_Movements',{movement_id:uid('MOV'),variant_id:v.variant_id,type:'cancel_restore',qty:+i.qty,order_id:o.order_id,created_at:now()});}});
  }
  setCell('Orders',o._row,'order_status',d.status);
  const ds={Dispatched:'Dispatched',Delivered:'Delivered',Completed:'Delivered'}[d.status]; if(ds) setCell('Orders',o._row,'delivery_status',ds);
  log(o.order_id,'order_status',o.order_status,d.status,who); return {ok:true};
}
function recordPayment(d,who){
  const o=rows('Orders').find(x=>x.order_id===d.orderId); if(!o) return fail('Order not found');
  const amt=Math.round(+d.amount*100)/100, refund=d.type==='refund', paid=+o.amount_paid;
  if(!(amt>0)) return fail('Enter an amount above 0');
  if(!refund&&amt>+o.total-paid+0.001) return fail('Amount is more than the outstanding balance');
  if(refund&&amt>paid+0.001) return fail('Refund is more than the amount paid');
  const np=refund?paid-amt:paid+amt, status=np<=0?(refund?'Refunded':'Unpaid'):(np<+o.total?'Partially Paid':'Paid');
  add('Payments',{payment_id:uid('PAY'),order_id:o.order_id,type:refund?'refund':'payment',amount:amt,method:d.method||'Other',paid_at:now(),reference:d.reference||'',note:d.note||'',admin:who});
  setCell('Orders',o._row,'amount_paid',np); setCell('Orders',o._row,'payment_status',status);
  log(o.order_id,'payment_status',o.payment_status,status,who); return {ok:true,payment_status:status,amount_paid:np};
}
function addExpense(d){
  if(!(+d.amount>0)||!d.category) return fail('Category and amount are required');
  add('Expenses',{expense_id:uid('EXP'),date:d.date||now().slice(0,10),category:d.category,description:d.description||'',amount:+d.amount,method:d.method||'',reference:d.reference||'',notes:d.notes||''}); return {ok:true};
}
function adminSummary(d){
  const from=d.from?new Date(d.from):new Date(0), to=d.to?new Date(d.to+'T23:59:59'):new Date();
  const os=rows('Orders').filter(o=>{const t=new Date(o.created_at);return t>=from&&t<=to;}), live=os.filter(o=>o.order_status!=='Cancelled'&&o.order_status!=='Returned');
  const ids={};live.forEach(o=>ids[o.order_id]=1);
  const cogs=rows('Order_Items').filter(i=>ids[i.order_id]).reduce((s,i)=>s+i.qty*i.unit_cost,0);
  const exp=rows('Expenses').filter(x=>{const t=new Date(x.date);return t>=from&&t<=to;}).reduce((s,x)=>s+ +x.amount,0);
  const rev=live.reduce((s,o)=>s+ +o.total,0), cash=live.reduce((s,o)=>s+ +o.amount_paid,0), by={};
  os.forEach(o=>by[o.order_status]=(by[o.order_status]||0)+1);
  const low=rows('Product_Variants').filter(v=>(v.active===true||v.active==='TRUE')&&+v.stock<=(+v.min_stock||0));
  return {ok:true,orders:os.length,byStatus:by,revenue:rev,cashReceived:cash,outstanding:rev-cash,cogs:cogs,grossProfit:rev-cogs,expenses:exp,netProfit:rev-cogs-exp,lowStock:low.length,
    note:'Estimates only. Revenue counts non-cancelled orders; cash counts recorded payments; COGS uses variant cost at time of sale.'};
}

function refreshDashboardAfterWrite(result){
  try{refreshDashboard();return result;}
  catch(err){console.error('Dashboard refresh failed after data was saved: '+err);return Object.assign({},result,{dashboardWarning:'Data was saved, but the Dashboard sheet could not refresh. Run refreshDashboard from Apps Script.'});}
}

function onEdit(e){
  if(!e||!e.range)return;
  const name=e.range.getSheet().getName();
  if(!Object.prototype.hasOwnProperty.call(S,name))return;
  try{refreshDashboard();}
  catch(err){console.error('Dashboard refresh failed after a sheet edit: '+err);}
}

function refreshDashboard(){
  const ss=SpreadsheetApp.getActive();
  const dash=ss.getSheetByName('Dashboard')||ss.insertSheet('Dashboard');
  dash.getCharts().forEach(chart=>dash.removeChart(chart));
  dash.clear();
  const orders=rows('Orders'),items=rows('Order_Items'),expenses=rows('Expenses');
  const products=rows('Products'),variants=rows('Product_Variants'),customers=rows('Customers'),requests=rows('Custom_Orders');
  const live=orders.filter(o=>!['cancelled','returned'].includes(String(o.order_status).toLowerCase()));
  const liveIds={};live.forEach(o=>liveIds[o.order_id]=true);
  const revenue=live.reduce((sum,o)=>sum+(Number(o.total)||0),0);
  const received=live.reduce((sum,o)=>sum+(Number(o.amount_paid)||0),0);
  const outstanding=live.reduce((sum,o)=>sum+(String(o.payment_status).toLowerCase()==='refunded'?0:Math.max(0,(Number(o.total)||0)-(Number(o.amount_paid)||0))),0);
  const cogs=items.filter(i=>liveIds[i.order_id]).reduce((sum,i)=>sum+(Number(i.qty)||0)*(Number(i.unit_cost)||0),0);
  const expenseTotal=expenses.reduce((sum,e)=>sum+(Number(e.amount)||0),0);
  const activeVariants=variants.filter(v=>v.active===true||v.active==='TRUE');
  const stockValue=activeVariants.reduce((sum,v)=>sum+(Number(v.stock)||0)*(Number(v.cost)||0),0);
  const lowStock=variants.filter(v=>(v.active===true||v.active==='TRUE')&&(Number(v.stock)||0)<=(Number(v.min_stock)||0)).length;
  const openRequests=requests.filter(r=>!['completed','closed','cancelled'].includes(String(r.status).toLowerCase())).length;
  const kpis=[
    ['Gross sales',revenue,'Payments received',received,'Outstanding balance',outstanding,'Estimated net profit',revenue-cogs-expenseTotal],
    ['Orders',orders.length,'Customers',customers.length,'Custom requests',openRequests,'Low-stock variants',lowStock],
    ['Active products',products.filter(p=>p.active===true||p.active==='TRUE').length,'Inventory cost value',stockValue,'Operating expenses',expenseTotal,'Estimated COGS',cogs]
  ];
  const tz=Session.getScriptTimeZone(),today=new Date(),monthly={};
  for(let offset=11;offset>=0;offset--){
    const date=new Date(today.getFullYear(),today.getMonth()-offset,1);
    const key=Utilities.formatDate(date,tz,'yyyy-MM');
    monthly[key]={label:Utilities.formatDate(date,tz,'MMM yyyy'),sales:0,orders:0};
  }
  live.forEach(o=>{
    const date=new Date(o.created_at);
    if(isNaN(date.getTime()))return;
    const key=Utilities.formatDate(date,tz,'yyyy-MM');
    if(monthly[key]){monthly[key].sales+=Number(o.total)||0;monthly[key].orders++;}
  });
  const statuses=STATUSES.map(status=>[status,orders.filter(o=>String(o.order_status)===status).length]);
  const best={};
  items.filter(i=>liveIds[i.order_id]).forEach(i=>{
    const name=String(i.product_name||'Unnamed product');
    best[name]=(best[name]||0)+(Number(i.qty)||0);
  });
  const topProducts=Object.keys(best).map(name=>[name,best[name]]).sort((a,b)=>b[1]-a[1]).slice(0,10);
  if(!topProducts.length)topProducts.push(['No sales yet',0]);

  dash.getRange('A1:I1').breakApart().merge().setValue('SOLEA GRACE  |  BUSINESS DASHBOARD');
  dash.getRange('A1:I1').setBackground('#14201B').setFontColor('#FFFFFF').setFontSize(18).setFontWeight('bold');
  dash.getRange('A2').setValue('Last refreshed');
  dash.getRange('B2').setValue(new Date());
  dash.getRange('B2').setNumberFormat('dd mmm yyyy, hh:mm');
  const labels=[['Gross sales','Payments received','Outstanding balance','Estimated net profit'],
    ['Orders','Customers','Open custom requests','Low-stock variants'],
    ['Active products','Inventory cost value','Operating expenses','Estimated COGS']];
  labels.forEach((row,r)=>{
    const sheetRow=4+r*3;
    for(let i=0;i<4;i++){
      const labelCol=1+i*2,valueCol=labelCol+1;
      dash.getRange(sheetRow,labelCol).setValue(row[i]).setFontColor('#5C6660').setFontWeight('bold');
      dash.getRange(sheetRow+1,valueCol).setValue(kpis[r][valueCol-1]).setFontSize(16).setFontWeight('bold').setBackground('#F3F1EC');
    }
  });
  [2,4,6,8].forEach(col=>dash.getRange(5,col).setNumberFormat('"GHS " #,##0.00'));
  [4,6,8].forEach(col=>dash.getRange(11,col).setNumberFormat('"GHS " #,##0.00'));
  dash.getRange(12,1,1,3).setValues([['Month','Sales (GHS)','Orders']]);
  dash.getRange(13,1,12,3).setValues(Object.keys(monthly).map(k=>[monthly[k].label,monthly[k].sales,monthly[k].orders]));
  dash.getRange(12,5,1,2).setValues([['Order status','Orders']]);
  dash.getRange(13,5,statuses.length,2).setValues(statuses);
  dash.getRange(12,8,1,2).setValues([['Best sellers','Units sold']]);
  dash.getRange(13,8,topProducts.length,2).setValues(topProducts);
  dash.getRange('A12:C12').setFontWeight('bold').setBackground('#E9E7E2');
  dash.getRange('E12:F12').setFontWeight('bold').setBackground('#E9E7E2');
  dash.getRange('H12:I12').setFontWeight('bold').setBackground('#E9E7E2');
  dash.getRange('B13:B24').setNumberFormat('"GHS " #,##0.00');
  dash.setFrozenRows(2);
  dash.setColumnWidth(1,170);dash.setColumnWidth(2,145);dash.setColumnWidth(3,110);
  dash.setColumnWidth(4,28);dash.setColumnWidth(5,160);dash.setColumnWidth(6,110);
  dash.setColumnWidth(7,28);dash.setColumnWidth(8,210);dash.setColumnWidth(9,110);
  dash.newChart().setChartType(Charts.ChartType.COLUMN).addRange(dash.getRange(12,1,13,2))
    .setPosition(27,1,0,0).setOption('title','Monthly gross sales').setOption('legend',{position:'none'})
    .setOption('colors',['#8F6F2A']).setOption('width',520).setOption('height',300).build();
  dash.newChart().setChartType(Charts.ChartType.PIE).addRange(dash.getRange(12,5,1+statuses.length,2))
    .setPosition(27,6,0,0).setOption('title','Orders by status').setOption('pieHole',0.45)
    .setOption('width',520).setOption('height',300).build();
  dash.newChart().setChartType(Charts.ChartType.BAR).addRange(dash.getRange(12,8,1+topProducts.length,2))
    .setPosition(44,1,0,0).setOption('title','Top-selling products').setOption('legend',{position:'none'})
    .setOption('colors',['#526B5B']).setOption('width',760).setOption('height',320).build();
}
