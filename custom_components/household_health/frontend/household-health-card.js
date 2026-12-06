var z=globalThis,j=z.ShadowRoot&&(z.ShadyCSS===void 0||z.ShadyCSS.nativeShadow)&&"adoptedStyleSheets"in Document.prototype&&"replace"in CSSStyleSheet.prototype,Q=Symbol(),fe=new WeakMap,R=class{constructor(e,t,s){if(this._$cssResult$=!0,s!==Q)throw Error("CSSResult is not constructable. Use `unsafeCSS` or `css` instead.");this.cssText=e,this.t=t}get styleSheet(){let e=this.o,t=this.t;if(j&&e===void 0){let s=t!==void 0&&t.length===1;s&&(e=fe.get(t)),e===void 0&&((this.o=e=new CSSStyleSheet).replaceSync(this.cssText),s&&fe.set(t,e))}return e}toString(){return this.cssText}},$e=r=>new R(typeof r=="string"?r:r+"",void 0,Q),_=(r,...e)=>{let t=r.length===1?r[0]:e.reduce((s,n,o)=>s+(i=>{if(i._$cssResult$===!0)return i.cssText;if(typeof i=="number")return i;throw Error("Value passed to 'css' function must be a 'css' function result: "+i+". Use 'unsafeCSS' to pass non-literal values, but take care to ensure page security.")})(n)+r[o+1],r[0]);return new R(t,r,Q)},ye=(r,e)=>{if(j)r.adoptedStyleSheets=e.map(t=>t instanceof CSSStyleSheet?t:t.styleSheet);else for(let t of e){let s=document.createElement("style"),n=z.litNonce;n!==void 0&&s.setAttribute("nonce",n),s.textContent=t.cssText,r.appendChild(s)}},ee=j?r=>r:r=>r instanceof CSSStyleSheet?(e=>{let t="";for(let s of e.cssRules)t+=s.cssText;return $e(t)})(r):r;var{is:Xe,defineProperty:Ze,getOwnPropertyDescriptor:Qe,getOwnPropertyNames:et,getOwnPropertySymbols:tt,getPrototypeOf:st}=Object,W=globalThis,_e=W.trustedTypes,rt=_e?_e.emptyScript:"",nt=W.reactiveElementPolyfillSupport,H=(r,e)=>r,te={toAttribute(r,e){switch(e){case Boolean:r=r?rt:null;break;case Object:case Array:r=r==null?r:JSON.stringify(r)}return r},fromAttribute(r,e){let t=r;switch(e){case Boolean:t=r!==null;break;case Number:t=r===null?null:Number(r);break;case Object:case Array:try{t=JSON.parse(r)}catch{t=null}}return t}},ve=(r,e)=>!Xe(r,e),be={attribute:!0,type:String,converter:te,reflect:!1,useDefault:!1,hasChanged:ve};Symbol.metadata??=Symbol("metadata"),W.litPropertyMetadata??=new WeakMap;var f=class extends HTMLElement{static addInitializer(e){this._$Ei(),(this.l??=[]).push(e)}static get observedAttributes(){return this.finalize(),this._$Eh&&[...this._$Eh.keys()]}static createProperty(e,t=be){if(t.state&&(t.attribute=!1),this._$Ei(),this.prototype.hasOwnProperty(e)&&((t=Object.create(t)).wrapped=!0),this.elementProperties.set(e,t),!t.noAccessor){let s=Symbol(),n=this.getPropertyDescriptor(e,s,t);n!==void 0&&Ze(this.prototype,e,n)}}static getPropertyDescriptor(e,t,s){let{get:n,set:o}=Qe(this.prototype,e)??{get(){return this[t]},set(i){this[t]=i}};return{get:n,set(i){let c=n?.call(this);o?.call(this,i),this.requestUpdate(e,c,s)},configurable:!0,enumerable:!0}}static getPropertyOptions(e){return this.elementProperties.get(e)??be}static _$Ei(){if(this.hasOwnProperty(H("elementProperties")))return;let e=st(this);e.finalize(),e.l!==void 0&&(this.l=[...e.l]),this.elementProperties=new Map(e.elementProperties)}static finalize(){if(this.hasOwnProperty(H("finalized")))return;if(this.finalized=!0,this._$Ei(),this.hasOwnProperty(H("properties"))){let t=this.properties,s=[...et(t),...tt(t)];for(let n of s)this.createProperty(n,t[n])}let e=this[Symbol.metadata];if(e!==null){let t=litPropertyMetadata.get(e);if(t!==void 0)for(let[s,n]of t)this.elementProperties.set(s,n)}this._$Eh=new Map;for(let[t,s]of this.elementProperties){let n=this._$Eu(t,s);n!==void 0&&this._$Eh.set(n,t)}this.elementStyles=this.finalizeStyles(this.styles)}static finalizeStyles(e){let t=[];if(Array.isArray(e)){let s=new Set(e.flat(1/0).reverse());for(let n of s)t.unshift(ee(n))}else e!==void 0&&t.push(ee(e));return t}static _$Eu(e,t){let s=t.attribute;return s===!1?void 0:typeof s=="string"?s:typeof e=="string"?e.toLowerCase():void 0}constructor(){super(),this._$Ep=void 0,this.isUpdatePending=!1,this.hasUpdated=!1,this._$Em=null,this._$Ev()}_$Ev(){this._$ES=new Promise(e=>this.enableUpdating=e),this._$AL=new Map,this._$E_(),this.requestUpdate(),this.constructor.l?.forEach(e=>e(this))}addController(e){(this._$EO??=new Set).add(e),this.renderRoot!==void 0&&this.isConnected&&e.hostConnected?.()}removeController(e){this._$EO?.delete(e)}_$E_(){let e=new Map,t=this.constructor.elementProperties;for(let s of t.keys())this.hasOwnProperty(s)&&(e.set(s,this[s]),delete this[s]);e.size>0&&(this._$Ep=e)}createRenderRoot(){let e=this.shadowRoot??this.attachShadow(this.constructor.shadowRootOptions);return ye(e,this.constructor.elementStyles),e}connectedCallback(){this.renderRoot??=this.createRenderRoot(),this.enableUpdating(!0),this._$EO?.forEach(e=>e.hostConnected?.())}enableUpdating(e){}disconnectedCallback(){this._$EO?.forEach(e=>e.hostDisconnected?.())}attributeChangedCallback(e,t,s){this._$AK(e,s)}_$ET(e,t){let s=this.constructor.elementProperties.get(e),n=this.constructor._$Eu(e,s);if(n!==void 0&&s.reflect===!0){let o=(s.converter?.toAttribute!==void 0?s.converter:te).toAttribute(t,s.type);this._$Em=e,o==null?this.removeAttribute(n):this.setAttribute(n,o),this._$Em=null}}_$AK(e,t){let s=this.constructor,n=s._$Eh.get(e);if(n!==void 0&&this._$Em!==n){let o=s.getPropertyOptions(n),i=typeof o.converter=="function"?{fromAttribute:o.converter}:o.converter?.fromAttribute!==void 0?o.converter:te;this._$Em=n;let c=i.fromAttribute(t,o.type);this[n]=c??this._$Ej?.get(n)??c,this._$Em=null}}requestUpdate(e,t,s,n=!1,o){if(e!==void 0){let i=this.constructor;if(n===!1&&(o=this[e]),s??=i.getPropertyOptions(e),!((s.hasChanged??ve)(o,t)||s.useDefault&&s.reflect&&o===this._$Ej?.get(e)&&!this.hasAttribute(i._$Eu(e,s))))return;this.C(e,t,s)}this.isUpdatePending===!1&&(this._$ES=this._$EP())}C(e,t,{useDefault:s,reflect:n,wrapped:o},i){s&&!(this._$Ej??=new Map).has(e)&&(this._$Ej.set(e,i??t??this[e]),o!==!0||i!==void 0)||(this._$AL.has(e)||(this.hasUpdated||s||(t=void 0),this._$AL.set(e,t)),n===!0&&this._$Em!==e&&(this._$Eq??=new Set).add(e))}async _$EP(){this.isUpdatePending=!0;try{await this._$ES}catch(t){Promise.reject(t)}let e=this.scheduleUpdate();return e!=null&&await e,!this.isUpdatePending}scheduleUpdate(){return this.performUpdate()}performUpdate(){if(!this.isUpdatePending)return;if(!this.hasUpdated){if(this.renderRoot??=this.createRenderRoot(),this._$Ep){for(let[n,o]of this._$Ep)this[n]=o;this._$Ep=void 0}let s=this.constructor.elementProperties;if(s.size>0)for(let[n,o]of s){let{wrapped:i}=o,c=this[n];i!==!0||this._$AL.has(n)||c===void 0||this.C(n,void 0,o,c)}}let e=!1,t=this._$AL;try{e=this.shouldUpdate(t),e?(this.willUpdate(t),this._$EO?.forEach(s=>s.hostUpdate?.()),this.update(t)):this._$EM()}catch(s){throw e=!1,this._$EM(),s}e&&this._$AE(t)}willUpdate(e){}_$AE(e){this._$EO?.forEach(t=>t.hostUpdated?.()),this.hasUpdated||(this.hasUpdated=!0,this.firstUpdated(e)),this.updated(e)}_$EM(){this._$AL=new Map,this.isUpdatePending=!1}get updateComplete(){return this.getUpdateComplete()}getUpdateComplete(){return this._$ES}shouldUpdate(e){return!0}update(e){this._$Eq&&=this._$Eq.forEach(t=>this._$ET(t,this[t])),this._$EM()}updated(e){}firstUpdated(e){}};f.elementStyles=[],f.shadowRootOptions={mode:"open"},f[H("elementProperties")]=new Map,f[H("finalized")]=new Map,nt?.({ReactiveElement:f}),(W.reactiveElementVersions??=[]).push("2.1.2");var ce=globalThis,Ae=r=>r,V=ce.trustedTypes,Se=V?V.createPolicy("lit-html",{createHTML:r=>r}):void 0,Re="$lit$",y=`lit$${Math.random().toFixed(9).slice(2)}$`,He="?"+y,it=`<${He}>`,A=document,k=()=>A.createComment(""),D=r=>r===null||typeof r!="object"&&typeof r!="function",he=Array.isArray,ot=r=>he(r)||typeof r?.[Symbol.iterator]=="function",se=`[ 	
\f\r]`,T=/<(?:(!--|\/[^a-zA-Z])|(\/?[a-zA-Z][^>\s]*)|(\/?$))/g,xe=/-->/g,we=/>/g,b=RegExp(`>|${se}(?:([^\\s"'>=/]+)(${se}*=${se}*(?:[^ 	
\f\r"'\`<>=]|("|')|))|$)`,"g"),Ee=/'/g,Ce=/"/g,Te=/^(?:script|style|textarea|title)$/i,le=r=>(e,...t)=>({_$litType$:r,strings:e,values:t}),p=le(1),x=le(2),Tt=le(3),S=Symbol.for("lit-noChange"),l=Symbol.for("lit-nothing"),Me=new WeakMap,v=A.createTreeWalker(A,129);function ke(r,e){if(!he(r)||!r.hasOwnProperty("raw"))throw Error("invalid template strings array");return Se!==void 0?Se.createHTML(e):e}var at=(r,e)=>{let t=r.length-1,s=[],n,o=e===2?"<svg>":e===3?"<math>":"",i=T;for(let c=0;c<t;c++){let a=r[c],d,u,h=-1,g=0;for(;g<a.length&&(i.lastIndex=g,u=i.exec(a),u!==null);)g=i.lastIndex,i===T?u[1]==="!--"?i=xe:u[1]!==void 0?i=we:u[2]!==void 0?(Te.test(u[2])&&(n=RegExp("</"+u[2],"g")),i=b):u[3]!==void 0&&(i=b):i===b?u[0]===">"?(i=n??T,h=-1):u[1]===void 0?h=-2:(h=i.lastIndex-u[2].length,d=u[1],i=u[3]===void 0?b:u[3]==='"'?Ce:Ee):i===Ce||i===Ee?i=b:i===xe||i===we?i=T:(i=b,n=void 0);let $=i===b&&r[c+1].startsWith("/>")?" ":"";o+=i===T?a+it:h>=0?(s.push(d),a.slice(0,h)+Re+a.slice(h)+y+$):a+y+(h===-2?c:$)}return[ke(r,o+(r[t]||"<?>")+(e===2?"</svg>":e===3?"</math>":"")),s]},P=class r{constructor({strings:e,_$litType$:t},s){let n;this.parts=[];let o=0,i=0,c=e.length-1,a=this.parts,[d,u]=at(e,t);if(this.el=r.createElement(d,s),v.currentNode=this.el.content,t===2||t===3){let h=this.el.content.firstChild;h.replaceWith(...h.childNodes)}for(;(n=v.nextNode())!==null&&a.length<c;){if(n.nodeType===1){if(n.hasAttributes())for(let h of n.getAttributeNames())if(h.endsWith(Re)){let g=u[i++],$=n.getAttribute(h).split(y),B=/([.?@])?(.*)/.exec(g);a.push({type:1,index:o,name:B[2],strings:$,ctor:B[1]==="."?ne:B[1]==="?"?ie:B[1]==="@"?oe:E}),n.removeAttribute(h)}else h.startsWith(y)&&(a.push({type:6,index:o}),n.removeAttribute(h));if(Te.test(n.tagName)){let h=n.textContent.split(y),g=h.length-1;if(g>0){n.textContent=V?V.emptyScript:"";for(let $=0;$<g;$++)n.append(h[$],k()),v.nextNode(),a.push({type:2,index:++o});n.append(h[g],k())}}}else if(n.nodeType===8)if(n.data===He)a.push({type:2,index:o});else{let h=-1;for(;(h=n.data.indexOf(y,h+1))!==-1;)a.push({type:7,index:o}),h+=y.length-1}o++}}static createElement(e,t){let s=A.createElement("template");return s.innerHTML=e,s}};function w(r,e,t=r,s){if(e===S)return e;let n=s!==void 0?t._$Co?.[s]:t._$Cl,o=D(e)?void 0:e._$litDirective$;return n?.constructor!==o&&(n?._$AO?.(!1),o===void 0?n=void 0:(n=new o(r),n._$AT(r,t,s)),s!==void 0?(t._$Co??=[])[s]=n:t._$Cl=n),n!==void 0&&(e=w(r,n._$AS(r,e.values),n,s)),e}var re=class{constructor(e,t){this._$AV=[],this._$AN=void 0,this._$AD=e,this._$AM=t}get parentNode(){return this._$AM.parentNode}get _$AU(){return this._$AM._$AU}u(e){let{el:{content:t},parts:s}=this._$AD,n=(e?.creationScope??A).importNode(t,!0);v.currentNode=n;let o=v.nextNode(),i=0,c=0,a=s[0];for(;a!==void 0;){if(i===a.index){let d;a.type===2?d=new N(o,o.nextSibling,this,e):a.type===1?d=new a.ctor(o,a.name,a.strings,this,e):a.type===6&&(d=new ae(o,this,e)),this._$AV.push(d),a=s[++c]}i!==a?.index&&(o=v.nextNode(),i++)}return v.currentNode=A,n}p(e){let t=0;for(let s of this._$AV)s!==void 0&&(s.strings!==void 0?(s._$AI(e,s,t),t+=s.strings.length-2):s._$AI(e[t])),t++}},N=class r{get _$AU(){return this._$AM?._$AU??this._$Cv}constructor(e,t,s,n){this.type=2,this._$AH=l,this._$AN=void 0,this._$AA=e,this._$AB=t,this._$AM=s,this.options=n,this._$Cv=n?.isConnected??!0}get parentNode(){let e=this._$AA.parentNode,t=this._$AM;return t!==void 0&&e?.nodeType===11&&(e=t.parentNode),e}get startNode(){return this._$AA}get endNode(){return this._$AB}_$AI(e,t=this){e=w(this,e,t),D(e)?e===l||e==null||e===""?(this._$AH!==l&&this._$AR(),this._$AH=l):e!==this._$AH&&e!==S&&this._(e):e._$litType$!==void 0?this.$(e):e.nodeType!==void 0?this.T(e):ot(e)?this.k(e):this._(e)}O(e){return this._$AA.parentNode.insertBefore(e,this._$AB)}T(e){this._$AH!==e&&(this._$AR(),this._$AH=this.O(e))}_(e){this._$AH!==l&&D(this._$AH)?this._$AA.nextSibling.data=e:this.T(A.createTextNode(e)),this._$AH=e}$(e){let{values:t,_$litType$:s}=e,n=typeof s=="number"?this._$AC(e):(s.el===void 0&&(s.el=P.createElement(ke(s.h,s.h[0]),this.options)),s);if(this._$AH?._$AD===n)this._$AH.p(t);else{let o=new re(n,this),i=o.u(this.options);o.p(t),this.T(i),this._$AH=o}}_$AC(e){let t=Me.get(e.strings);return t===void 0&&Me.set(e.strings,t=new P(e)),t}k(e){he(this._$AH)||(this._$AH=[],this._$AR());let t=this._$AH,s,n=0;for(let o of e)n===t.length?t.push(s=new r(this.O(k()),this.O(k()),this,this.options)):s=t[n],s._$AI(o),n++;n<t.length&&(this._$AR(s&&s._$AB.nextSibling,n),t.length=n)}_$AR(e=this._$AA.nextSibling,t){for(this._$AP?.(!1,!0,t);e!==this._$AB;){let s=Ae(e).nextSibling;Ae(e).remove(),e=s}}setConnected(e){this._$AM===void 0&&(this._$Cv=e,this._$AP?.(e))}},E=class{get tagName(){return this.element.tagName}get _$AU(){return this._$AM._$AU}constructor(e,t,s,n,o){this.type=1,this._$AH=l,this._$AN=void 0,this.element=e,this.name=t,this._$AM=n,this.options=o,s.length>2||s[0]!==""||s[1]!==""?(this._$AH=Array(s.length-1).fill(new String),this.strings=s):this._$AH=l}_$AI(e,t=this,s,n){let o=this.strings,i=!1;if(o===void 0)e=w(this,e,t,0),i=!D(e)||e!==this._$AH&&e!==S,i&&(this._$AH=e);else{let c=e,a,d;for(e=o[0],a=0;a<o.length-1;a++)d=w(this,c[s+a],t,a),d===S&&(d=this._$AH[a]),i||=!D(d)||d!==this._$AH[a],d===l?e=l:e!==l&&(e+=(d??"")+o[a+1]),this._$AH[a]=d}i&&!n&&this.j(e)}j(e){e===l?this.element.removeAttribute(this.name):this.element.setAttribute(this.name,e??"")}},ne=class extends E{constructor(){super(...arguments),this.type=3}j(e){this.element[this.name]=e===l?void 0:e}},ie=class extends E{constructor(){super(...arguments),this.type=4}j(e){this.element.toggleAttribute(this.name,!!e&&e!==l)}},oe=class extends E{constructor(e,t,s,n,o){super(e,t,s,n,o),this.type=5}_$AI(e,t=this){if((e=w(this,e,t,0)??l)===S)return;let s=this._$AH,n=e===l&&s!==l||e.capture!==s.capture||e.once!==s.once||e.passive!==s.passive,o=e!==l&&(s===l||n);n&&this.element.removeEventListener(this.name,this,s),o&&this.element.addEventListener(this.name,this,e),this._$AH=e}handleEvent(e){typeof this._$AH=="function"?this._$AH.call(this.options?.host??this.element,e):this._$AH.handleEvent(e)}},ae=class{constructor(e,t,s){this.element=e,this.type=6,this._$AN=void 0,this._$AM=t,this.options=s}get _$AU(){return this._$AM._$AU}_$AI(e){w(this,e)}};var ct=ce.litHtmlPolyfillSupport;ct?.(P,N),(ce.litHtmlVersions??=[]).push("3.3.3");var De=(r,e,t)=>{let s=t?.renderBefore??e,n=s._$litPart$;if(n===void 0){let o=t?.renderBefore??null;s._$litPart$=n=new N(e.insertBefore(k(),o),o,void 0,t??{})}return n._$AI(r),n};var de=globalThis,m=class extends f{constructor(){super(...arguments),this.renderOptions={host:this},this._$Do=void 0}createRenderRoot(){let e=super.createRenderRoot();return this.renderOptions.renderBefore??=e.firstChild,e}update(e){let t=this.render();this.hasUpdated||(this.renderOptions.isConnected=this.isConnected),super.update(e),this._$Do=De(t,this.renderRoot,this.renderOptions)}connectedCallback(){super.connectedCallback(),this._$Do?.setConnected(!0)}disconnectedCallback(){super.disconnectedCallback(),this._$Do?.setConnected(!1)}render(){return S}};m._$litElement$=!0,m.finalized=!0,de.litElementHydrateSupport?.({LitElement:m});var ht=de.litElementPolyfillSupport;ht?.({LitElement:m});(de.litElementVersions??=[]).push("4.2.2");function O(r){if(r===void 0)return"\u2013";let e=Math.round(r),t=Math.floor(e/60),s=e%60;return t>0?`${t}h ${s}m`:`${s}m`}function U(r){return r===void 0?"\u2013":Math.round(r).toLocaleString("en-US")}function Pe(r,e){if(typeof r!="string")return;let t=new Date(r).getTime();if(Number.isNaN(t))return;let s=Math.max(0,Math.floor((e.getTime()-t)/6e4));if(s<1)return"just now";if(s<60)return`${s} min ago`;let n=Math.floor(s/60);return n<48?`${n} h ago`:`${Math.floor(n/24)} d ago`}function L(r){return`${String(r.getHours()).padStart(2,"0")}:${String(r.getMinutes()).padStart(2,"0")}`}function Ne(r){return r.toLocaleDateString("en-US",{weekday:"short"})}var lt="household_health";function F(r){let e=new Map;for(let[t,s]of Object.entries(r.entities)){let n=dt(s);if(!n)continue;let o=e.get(n.deviceId)??{deviceId:n.deviceId,name:pt(r,n.deviceId),entities:{}};o.entities[n.metric]=t,e.set(n.deviceId,o)}return[...e.values()].sort((t,s)=>t.name.localeCompare(s.name))}function dt(r){let e=r?.device_id,t=r?.translation_key;if(!(r?.platform!==lt||!e||!t))return{deviceId:e,metric:t}}function pt(r,e){let t=r.devices[e];return t?.name_by_user??t?.name??e}function K(r,e){return e?.length?e.map(s=>s.toLowerCase()).map(s=>r.find(n=>n.name.toLowerCase()===s)).filter(s=>s!==void 0):r}function C(r,e,t){let s=e.entities[t],n=s?r.states[s]?.state:void 0;if(!n)return;let o=Number(n);return Number.isFinite(o)?o:void 0}function G(r,e,t,s){let n=e.entities[t];return n?r.states[n]?.attributes[s]:void 0}function Oe(r,e){return r===void 0||!(e>0)?0:Math.min(Math.max(r/e,0),1)}function Ue(r,e){if(!(r===void 0||!(e>0)))return Math.round(r/e*100)}function Le(r,e){let t=2*Math.PI*r;return{circumference:t,offset:t*(1-e)}}function Ge(r){let e=r.getFullYear(),t=String(r.getMonth()+1).padStart(2,"0"),s=String(r.getDate()).padStart(2,"0");return`${e}-${t}-${s}`}function Ie(r,e){return Array.from({length:r},(t,s)=>{let n=new Date(e.getFullYear(),e.getMonth(),e.getDate());return n.setDate(n.getDate()-(r-1-s)),n})}function ut(r,e,t){let s=t.map(Ge);return e.map(n=>{let o=new Map;for(let i of r[n]??[])o.set(Ge(new Date(i.start)),i.change??0);return s.map(i=>o.get(i)??0)})}async function Be(r,e,t){let s=t[0];if(!s||e.length===0)return e.map(()=>[]);let n=await r.callWS({type:"recorder/statistics_during_period",start_time:s.toISOString(),statistic_ids:e,period:"day",types:["change"]});return ut(n,e,t)}var q=_`
  :host {
    --hh-steps: var(--hh-steps-color, #43a047);
    --hh-sleep: var(--hh-sleep-color, #5c6bc0);
    --hh-energy: var(--hh-energy-color, #fb8c00);
    --hh-track: var(--divider-color, rgba(127, 127, 127, 0.2));
    --hh-muted: var(--secondary-text-color, #727272);
  }
  .content {
    padding: 0 16px 16px;
  }
  .empty,
  .muted {
    color: var(--hh-muted);
    font-size: 0.9em;
  }
  .warn {
    color: var(--warning-color, #ffa600);
  }
  svg text {
    fill: var(--hh-muted);
    font-size: 10px;
  }
`;var mt={steps:1e4,sleep:480,energy:2500},gt=10*6e4,je=[{metric:"steps",radius:52,goal:"steps",label:"Steps",color:"var(--hh-steps)",format:U},{metric:"sleep_duration",radius:40,goal:"sleep",label:"Sleep",color:"var(--hh-sleep)",format:O},{metric:"total_energy",radius:28,goal:"energy",label:"Energy",color:"var(--hh-energy)",format:r=>r===void 0?"\u2013":`${U(r)} kcal`}],J=["var(--hh-member-1, #1e88e5)","var(--hh-member-2, #e53935)","var(--hh-member-3, #8e24aa)","var(--hh-member-4, #00897b)"];function ft(r){if(typeof r!="object"||r===null)throw new Error("Invalid configuration");let e=r;return $t(e.goals??{}),yt(e.days??7),e}function $t(r){for(let[e,t]of Object.entries(r))if(typeof t!="number"||!(t>0))throw new Error(`goals.${e} must be a positive number`)}function yt(r){if(!Number.isInteger(r)||r<1||r>31)throw new Error("days must be 1-31")}var Y=class extends m{constructor(){super(...arguments);this._fetchedAt=0}static{this.properties={hass:{attribute:!1},_config:{state:!0},_daily:{state:!0}}}static getStubConfig(){return{type:"custom:household-health-card"}}setConfig(t){this._config=ft(t)}getCardSize(){return this._config?.show_chart===!1?3:6}get goals(){return{...mt,...this._config?.goals}}get members(){return!this.hass||!this._config?[]:K(F(this.hass),this._config.members)}updated(){this.refreshChart()}async refreshChart(t=Date.now()){if(!this.hass||!this._config||this._config.show_chart===!1)return;let s=this.members.flatMap(a=>a.entities.steps?[{name:a.name,id:a.entities.steps}]:[]),n=s.map(a=>a.id),o=this._config.days??7,i=JSON.stringify([n,o]);if(i===this._fetchKey&&t-this._fetchedAt<gt)return;this._fetchKey=i,this._fetchedAt=t;let c=Ie(o,new Date(t));try{let a=await Be(this.hass,n,c);this._daily={names:s.map(d=>d.name),days:c,series:a}}catch{this._daily=void 0}}render(){let t=this.hass;if(!t||!this._config)return l;let s=this.members,n=s.length===0?p`<div class="empty">
            No household members yet. Add one under Settings → Devices & services → Household
            Health.
          </div>`:p`<div class="members">${s.map(o=>this.renderMember(t,o))}</div>
            ${this.renderChart()}`;return p`<ha-card .header=${this._config.title??"Household Health"}>
      <div class="content">${n}</div>
    </ha-card>`}renderMember(t,s){let n=this.goals,o=C(t,s,"resting_heart_rate");return p`<div class="member">
      <div class="name">${s.name}</div>
      ${_t(t,s,n)}
      <ul class="legend">
        ${je.map(i=>{let c=C(t,s,i.metric),a=Ue(c,n[i.goal]);return p`<li>
            <span class="dot" style="background:${i.color}"></span>${i.label}
            <b>${i.format(c)}</b
            >${a===void 0?l:p` <span class="muted">${a}%</span>`}
          </li>`})}
      </ul>
      ${o===void 0?l:p`<div class="muted">♥ ${U(o)} bpm resting</div>`}
      ${bt(t,s)}
    </div>`}renderChart(){let t=this._daily;return this._config?.show_chart===!1||!t||t.names.length===0?l:p`<div class="chart">
      <div class="chart-title">Steps per day</div>
      ${At(t.series,t.days)}
      <div class="chart-legend">
        ${t.names.map((s,n)=>p`<span
              ><span
                class="dot"
                style="background:${J[n%J.length]}"
              ></span
              >${s}</span
            >`)}
      </div>
    </div>`}static{this.styles=[q,_`
      .members {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 16px;
      }
      .member {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 4px;
      }
      .name {
        font-weight: 500;
        font-size: 1.1em;
      }
      .rings {
        width: 120px;
        height: 120px;
      }
      .legend {
        list-style: none;
        margin: 0;
        padding: 0;
        font-size: 0.9em;
      }
      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        margin-right: 6px;
      }
      .chart {
        margin-top: 16px;
      }
      .chart-title {
        font-weight: 500;
        margin-bottom: 4px;
      }
      .chart svg {
        width: 100%;
        height: 140px;
      }
      .chart-legend {
        display: flex;
        gap: 12px;
        justify-content: center;
        font-size: 0.85em;
      }
    `]}};function _t(r,e,t){return p`<svg class="rings" viewBox="0 0 120 120" role="img" aria-label="Activity rings">
    ${je.map(s=>{let n=Oe(C(r,e,s.metric),t[s.goal]),{circumference:o,offset:i}=Le(s.radius,n);return x`<circle cx="60" cy="60" r=${s.radius} fill="none" stroke="var(--hh-track)" stroke-width="10" />
        <circle class="ring" data-metric=${s.metric} cx="60" cy="60" r=${s.radius} fill="none"
          stroke=${s.color} stroke-width="10" stroke-linecap="round"
          stroke-dasharray=${o} stroke-dashoffset=${i}
          transform="rotate(-90 60 60)" />`})}
  </svg>`}function bt(r,e){if(G(r,e,"steps","stale")!==!0)return l;let t=Pe(G(r,e,"steps","measured_at"),new Date);return p`<div class="warn">Last synced ${t??"a while ago"}</div>`}var ze=300,pe=120,vt=14;function At(r,e){let t=Math.max(1,...r.flat()),s=ze/Math.max(e.length,1),n=s*.8/Math.max(r.length,1),o=pe-vt;return p`<svg
    viewBox="0 0 ${ze} ${pe}"
    preserveAspectRatio="none"
    role="img"
    aria-label="Steps per day"
  >
    ${r.map((i,c)=>i.map((a,d)=>{let u=a/t*o,h=d*s+s*.1+c*n;return x`<rect class="bar" x=${h} y=${o-u} width=${n*.9} height=${u}
          fill=${J[c%J.length]}><title>${U(a)}</title></rect>`}))}
    ${e.map((i,c)=>x`<text x=${c*s+s/2} y=${pe-2} text-anchor="middle">${Ne(i)}</text>`)}
  </svg>`}var I=["awake","rem","light","deep"],St={awake:"awake",awake_in_bed:"awake",out_of_bed:"awake",rem:"rem",light:"light",sleeping:"light",unknown:"light",deep:"deep"};function We(r){if(typeof r!="string")return;let e=new Date(r);return Number.isNaN(e.getTime())?void 0:e}function Ve(r){if(!Array.isArray(r))return[];let e=[];for(let t of r){let{stage:s,start:n,end:o}=t??{},i=We(n),c=We(o),a=typeof s=="string"?St[s]:void 0;!a||!i||!c||c<=i||e.push({stage:s,group:a,start:i,end:c})}return e.sort((t,s)=>t.start.getTime()-s.start.getTime())}function Fe(r){return r.length>0}function ue(r){return{start:r[0].start,end:new Date(Math.max(...r.map(e=>e.end.getTime())))}}function Ke(r,e){let{start:t,end:s}=ue(r),n=t.getTime(),o=s.getTime()-n;return r.map(i=>({...i,row:I.indexOf(i.group),x:(i.start.getTime()-n)/o*e,width:(i.end.getTime()-i.start.getTime())/o*e}))}function qe(r){let e={awake:0,rem:0,light:0,deep:0};for(let t of r)e[t.group]+=(t.end.getTime()-t.start.getTime())/6e4;return e}var ge={awake:"Awake",rem:"REM",light:"Light",deep:"Deep"},Je={awake:"var(--hh-stage-awake, #ef6c00)",rem:"var(--hh-stage-rem, #29b6f6)",light:"var(--hh-stage-light, #5c6bc0)",deep:"var(--hh-stage-deep, #283593)"},X=44,me=256,M=22,Ye=16,Z=class extends m{static{this.properties={hass:{attribute:!1},_config:{state:!0}}}static getStubConfig(){return{type:"custom:household-health-sleep-card"}}setConfig(e){if(typeof e!="object"||e===null)throw new Error("Invalid configuration");this._config=e}getCardSize(){return 4}get member(){if(!this.hass||!this._config)return;let e=this._config.member?[this._config.member]:void 0;return K(F(this.hass),e)[0]}render(){if(!this.hass||!this._config)return l;let e=this.member,t=this._config.title??(e?`${e.name}'s sleep`:"Sleep");return p`<ha-card .header=${t}>
      <div class="content">
        ${e?this.renderSleep(this.hass,e):this.renderMissing()}
      </div>
    </ha-card>`}renderMissing(){let e=this._config?.member;return p`<div class="empty">
      ${e?`No Household Health member called "${e}".`:"No household members yet."}
    </div>`}renderSleep(e,t){let s=Ve(G(e,t,"sleep_duration","stages")),n=C(e,t,"sleep_duration"),o=p`<div class="total">
      ${O(n)} <span class="muted">asleep</span>
    </div>`;if(!Fe(s))return p`${o}
        <div class="empty">No sleep stage data for the last night.</div>`;let i=qe(s);return p`${o}${xt(s)}
      <ul class="totals">
        ${I.map(c=>p`<li>
              <span class="dot" style="background:${Je[c]}"></span>${ge[c]}
              <b>${O(i[c])}</b>
            </li>`)}
      </ul>`}static{this.styles=[q,_`
      .total {
        font-size: 1.6em;
        font-weight: 500;
        margin-bottom: 8px;
      }
      .total .muted {
        font-size: 0.6em;
      }
      .hypnogram {
        width: 100%;
        height: ${4*M+Ye}px;
      }
      .totals {
        display: flex;
        flex-wrap: wrap;
        gap: 12px;
        list-style: none;
        margin: 8px 0 0;
        padding: 0;
        font-size: 0.9em;
      }
      .dot {
        display: inline-block;
        width: 8px;
        height: 8px;
        border-radius: 2px;
        margin-right: 6px;
      }
    `]}};function xt(r){let e=Ke(r,me),{start:t,end:s}=ue(r),n=I.length*M+Ye,o=L(s);return p`<svg
    class="hypnogram"
    viewBox="0 0 ${X+me} ${n}"
    preserveAspectRatio="none"
    role="img"
    aria-label="Sleep stages"
  >
    ${I.map((i,c)=>x`<text x="0" y=${c*M+M/2+3}>${ge[i]}</text>`)}
    ${e.map(i=>x`<rect class="segment" data-stage=${i.group} x=${X+i.x} y=${i.row*M+3}
        width=${Math.max(i.width,.5)} height=${M-6} rx="2" fill=${Je[i.group]}>
        <title>${ge[i.group]} ${L(i.start)}–${L(i.end)}</title></rect>`)}
    <text class="axis" x=${X} y=${n-3}>${L(t)}</text>
    <text class="axis" x=${X+me} y=${n-3} text-anchor="end">${o}</text>
  </svg>`}var wt=[["household-health-card",Y,"Household Health","Everyone's steps, sleep and energy rings side by side, with a daily steps chart."],["household-health-sleep-card",Z,"Household Health sleep","Last night's sleep stages as a timeline."]];function Et(){window.customCards??=[];for(let[r,e,t,s]of wt)customElements.get(r)||(customElements.define(r,e),window.customCards.push({type:r,name:t,description:s,preview:!0}))}Et();export{Et as registerCards};
