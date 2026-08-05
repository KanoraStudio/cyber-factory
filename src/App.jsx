import React, { useState, useEffect, useRef } from 'react';
import { Zap, Cpu, Battery, Wifi, Radio, Trophy, Users, Save, Crown, LogOut, Star, ShoppingCart, TrendingUp, Settings, Award, Gift, Volume2, VolumeX } from 'lucide-react';
import { auth, db } from './firebase';
import {
  signInAnonymously, signInWithPopup, GoogleAuthProvider,
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged
} from 'firebase/auth';
import { doc, setDoc, getDoc, collection, query, orderBy, limit, onSnapshot } from 'firebase/firestore';

// ============================================================
// 定数
// ============================================================
const INIT_GENS = [
  { id:1,  name:'ナノボット',            cost:10,      owned:0, production:0.1,       icon:'Cpu'    },
  { id:2,  name:'エネルギーコア',        cost:100,     owned:0, production:1,         icon:'Battery'},
  { id:3,  name:'クォンタムリアクター',  cost:1000,    owned:0, production:8,         icon:'Zap'    },
  { id:4,  name:'ニューラルネット',      cost:10000,   owned:0, production:50,        icon:'Wifi'   },
  { id:5,  name:'ディメンションゲート',  cost:100000,  owned:0, production:500,       icon:'Radio'  },
  { id:6,  name:'タキオン加速器',        cost:1e6,     owned:0, production:4000,      icon:'Zap'    },
  { id:7,  name:'ダークエネルギー炉',    cost:1e7,     owned:0, production:30000,     icon:'Star'   },
  { id:8,  name:'マルチバース発電機',    cost:1e8,     owned:0, production:200000,    icon:'Wifi'   },
  { id:9,  name:'ビッグバン炉心',        cost:1e9,     owned:0, production:1500000,   icon:'Radio'  },
  { id:10, name:'オメガシンギュラリティ', cost:1e10,   owned:0, production:10000000,  icon:'Crown'  },
];

const UPGRADES = [
  { id:1,  name:'サイバー強化',      cost:50,      type:'click', multi:2   },
  { id:2,  name:'バイオニック義手',  cost:500,     type:'click', multi:5   },
  { id:3,  name:'ニューロリンク',    cost:5000,    type:'click', multi:10  },
  { id:4,  name:'トランスヒューマン', cost:50000,   type:'click', multi:50  },
  { id:5,  name:'量子指先',          cost:500000,  type:'click', multi:100 },
  { id:6,  name:'次元パンチ',        cost:5000000, type:'click', multi:250 },
  { id:7,  name:'効率化プロトコル',   cost:2000,    type:'global', multi:1.5 },
  { id:8,  name:'並列演算コア',      cost:20000,   type:'global', multi:1.5 },
  { id:9,  name:'量子並列処理',      cost:200000,  type:'global', multi:2   },
  { id:10, name:'無限ループ最適化',  cost:2000000, type:'global', multi:2   },
  { id:11, name:'エントロピー逆転',  cost:2e7,     type:'global', multi:2.5 },
  { id:12, name:'ナノボット群体制御', cost:300,     type:'gen', genId:1, multi:3 },
  { id:13, name:'コア共鳴増幅',      cost:3000,    type:'gen', genId:2, multi:3 },
  { id:14, name:'リアクター過負荷',   cost:30000,   type:'gen', genId:3, multi:3 },
  { id:15, name:'ネット帯域拡張',    cost:300000,  type:'gen', genId:4, multi:3 },
  { id:16, name:'ゲート安定化',      cost:3000000, type:'gen', genId:5, multi:3 },
];

const ACHIEVEMENTS = [
  { id:'click_100',    name:'クリック見習い',   desc:'100回クリックする',        check: s => s.clicks >= 100,        icon:'Zap' },
  { id:'click_1000',   name:'クリック職人',     desc:'1,000回クリックする',      check: s => s.clicks >= 1000,       icon:'Zap' },
  { id:'click_10000',  name:'クリックマスター', desc:'10,000回クリックする',     check: s => s.clicks >= 10000,      icon:'Zap' },
  { id:'energy_1k',    name:'最初の一歩',       desc:'累計1,000エネルギー到達',  check: s => s.hi >= 1000,           icon:'Battery' },
  { id:'energy_1m',    name:'百万長者',         desc:'累計100万エネルギー到達',  check: s => s.hi >= 1e6,            icon:'Battery' },
  { id:'energy_1b',    name:'億万長者',         desc:'累計10億エネルギー到達',   check: s => s.hi >= 1e9,            icon:'Crown' },
  { id:'gen_owner_10',  name:'コレクター',       desc:'ジェネレーター合計10個所有', check: s => s.totalOwned >= 10,   icon:'Cpu' },
  { id:'gen_owner_100', name:'工場長',           desc:'ジェネレーター合計100個所有', check: s => s.totalOwned >= 100, icon:'Cpu' },
  { id:'upgrade_5',    name:'研究者',           desc:'アップグレード5個購入',     check: s => s.bought.length >= 5,   icon:'Star' },
  { id:'upgrade_all',  name:'完全体',           desc:'全アップグレード購入',      check: s => s.bought.length >= 16, icon:'Crown' },
  { id:'prestige_1',   name:'転生者',           desc:'初めてプレステージする',    check: s => s.presN >= 1,           icon:'Star' },
  { id:'prestige_5',   name:'輪廻の支配者',     desc:'プレステージ5回達成',       check: s => s.presN >= 5,           icon:'Crown' },
];

const ICONS = { Cpu, Battery, Zap, Wifi, Radio, Star, Crown, Award };
const PRESTIGE_MIN = 1e7;

function fmt(n) {
  if (n >= 1e12) return (n/1e12).toFixed(2)+'T';
  if (n >= 1e9)  return (n/1e9).toFixed(2)+'B';
  if (n >= 1e6)  return (n/1e6).toFixed(2)+'M';
  if (n >= 1e3)  return (n/1e3).toFixed(2)+'K';
  return Math.floor(n).toLocaleString();
}

function useIsMobile() {
  const [isMobile, setIsMobile] = useState(
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);
  return isMobile;
}

function useSoundEngine(enabled) {
  const ctxRef = useRef(null);
  const getCtx = () => {
    if (!ctxRef.current) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctxRef.current = new AC();
    }
    if (ctxRef.current.state === 'suspended') ctxRef.current.resume();
    return ctxRef.current;
  };
  const beep = (freq, dur = 0.08, type = 'sine', vol = 0.15, delay = 0) => {
    if (!enabled) return;
    try {
      const ctx = getCtx();
      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain); gain.connect(ctx.destination);
      osc.start(t0); osc.stop(t0 + dur);
    } catch (e) {}
  };
  return {
    click: () => beep(600 + Math.random()*200, 0.06, 'triangle', 0.1),
    buy: () => { beep(400, 0.08, 'square', 0.12); beep(600, 0.08, 'square', 0.1, 0.05); },
    error: () => beep(150, 0.15, 'sawtooth', 0.08),
    save: () => { beep(500, 0.1, 'sine', 0.12); beep(700, 0.1, 'sine', 0.12, 0.1); beep(900, 0.15, 'sine', 0.12, 0.2); },
    prestige: () => { [400,600,800,1000,1300].forEach((f,i)=>beep(f,0.2,'sine',0.15,i*0.1)); },
    achievement: () => { beep(700,0.1,'triangle',0.15); beep(1000,0.15,'triangle',0.15,0.1); },
    bonus: () => { [500,700,900,1200].forEach((f,i)=>beep(f,0.12,'square',0.12,i*0.06)); },
    crit: () => beep(1200, 0.1, 'sawtooth', 0.1),
  };
}

export default function App() {
  const isMobile = useIsMobile();

  const [user, setUser]             = useState(null);
  const [loginMode, setLoginMode]   = useState('select');
  const [showLogin, setShowLogin]   = useState(true);
  const [email, setEmail]           = useState('');
  const [password, setPassword]     = useState('');
  const [loginErr, setLoginErr]     = useState('');

  const [energy, setEnergy]         = useState(0);
  const [clickPow, setClickPow]     = useState(1);
  const [clicks, setClicks]         = useState(0);
  const [gens, setGens]             = useState(INIT_GENS);
  const [bought, setBought]         = useState([]);
  const [hi, setHi]                 = useState(0);
  const [presN, setPresN]           = useState(0);
  const [presB, setPresB]           = useState(1);

  const [uname, setUname]           = useState('');
  const [unameIn, setUnameIn]       = useState('');
  const [showUname, setShowUname]   = useState(false);
  const [lb, setLb]                 = useState([]);
  const [showLb, setShowLb]         = useState(false);
  const [showAcc, setShowAcc]       = useState(false);
  const [showPres, setShowPres]     = useState(false);
  const [saveMsg, setSaveMsg]       = useState('');
  const [tab, setTab]               = useState('buy');
  const [mode, setMode]             = useState(1);
  const [clickAnim, setClickAnim]   = useState(false);
  const [showAd, setShowAd]         = useState(false);
  const [adN, setAdN]               = useState(5);
  const [mobilePane, setMobilePane] = useState('click');

  const [achieved, setAchieved]     = useState([]);
  const [showAch, setShowAch]       = useState(false);
  const [achToast, setAchToast]     = useState(null);
  const [particles, setParticles]   = useState([]);
  const [crit, setCrit]             = useState(false);
  const [floatNums, setFloatNums]   = useState([]);
  const [soundOn, setSoundOn]       = useState(true);
  const [presBonusToast, setPresBonusToast] = useState(null);
  const sfx = useSoundEngine(soundOn);
  const particleId = useRef(0);

  useEffect(() => {
    return onAuthStateChanged(auth, async u => {
      if (u) { setUser(u); setShowLogin(false); await load(u); }
      else   { setUser(null); setShowLogin(true); }
    });
  }, []);

  useEffect(() => {
    const q = query(collection(db,'leaderboard'), orderBy('highScore','desc'), limit(10));
    return onSnapshot(q, s => setLb(s.docs.map(d=>({id:d.id,...d.data()}))), ()=>{});
  }, []);

  useEffect(() => {
    const iv = setInterval(() => {
      const gMulti = bought.reduce((m,id)=>{
        const u = UPGRADES.find(x=>x.id===id);
        return (u && u.type==='global') ? m*u.multi : m;
      }, 1);
      const r = gens.reduce((s,g)=>{
        const genM = bought.reduce((m,id)=>{
          const u = UPGRADES.find(x=>x.id===id);
          return (u && u.type==='gen' && u.genId===g.id) ? m*u.multi : m;
        }, 1);
        return s + g.production*g.owned*genM;
      },0);
      if (r>0) setEnergy(e=>e+r*presB*gMulti);
    }, 1000);
    return ()=>clearInterval(iv);
  }, [gens, presB, bought]);

  useEffect(() => {
    if (!user) return;
    const iv = setInterval(()=>save(false), 30000);
    return ()=>clearInterval(iv);
  }, [user, energy, clickPow, clicks, gens, bought, hi, presN, presB, uname, achieved]);

  useEffect(() => {
    if (!showAd || adN<=0) return;
    const t = setTimeout(()=>setAdN(c=>c-1), 1000);
    return ()=>clearTimeout(t);
  }, [showAd, adN]);

  useEffect(() => {
    const totalOwned = gens.reduce((s,g)=>s+g.owned,0);
    const state = { clicks, hi, totalOwned, bought, presN };
    ACHIEVEMENTS.forEach(a => {
      if (!achieved.includes(a.id) && a.check(state)) {
        setAchieved(prev => [...prev, a.id]);
        sfx.achievement();
        setAchToast(a);
        setTimeout(()=>setAchToast(null), 3500);
      }
    });
  }, [clicks, hi, gens, bought, presN]);

  const load = async u => {
    try {
      const ud = await getDoc(doc(db,'users',u.uid));
      if (ud.exists()) setUname(ud.data().username||'');
      else if (u.displayName) setUname(u.displayName);

      const sd = await getDoc(doc(db,'saves',u.uid));
      if (sd.exists()) {
        const d = sd.data();
        setEnergy(d.energy||0);
        setClickPow(d.clickPow||1);
        setClicks(d.clicks||0);
        setHi(d.hi||0);
        setPresN(d.presN||0);
        setPresB(d.presB||1);
        if (d.gens)  setGens(d.gens);
        if (d.bought) setBought(d.bought);
        if (d.achieved) setAchieved(d.achieved);
        if (d.lastSaved) {
          const secs=(Date.now()-new Date(d.lastSaved).getTime())/1000;
          const rate=(d.gens||INIT_GENS).reduce((s,g)=>s+g.production*g.owned,0);
          const earn=Math.min(secs*rate*0.5, rate*8*3600);
          if (earn>0) {
            setEnergy(e=>e+earn);
            setSaveMsg(`📴 +${fmt(earn)} (オフライン)`);
            setTimeout(()=>setSaveMsg(''),4000);
          }
        }
      }
    } catch(e){ console.error(e); }
  };

  const save = async (showAdAfter=true) => {
    if (!user) return;
    try {
      const newHi = Math.max(hi, Math.floor(energy));
      await setDoc(doc(db,'saves',user.uid), {
        energy,clickPow,clicks,gens,bought,hi:newHi,presN,presB,achieved,
        lastSaved:new Date().toISOString()
      },{merge:true});
      if (uname && !user.isAnonymous && Math.floor(energy)>hi) {
        try {
          await setDoc(doc(db,'leaderboard',user.uid),{username:uname,highScore:Math.floor(energy),updatedAt:new Date().toISOString()},{merge:true});
        } catch(e){}
      }
      if (newHi>hi) setHi(newHi);
      sfx.save();
      setSaveMsg('✅ 保存完了');
      setTimeout(()=>setSaveMsg(''),2000);
      if (showAdAfter) { setAdN(5); setShowAd(true); }
    } catch(e){
      sfx.error();
      setSaveMsg('❌ '+e.message);
      setTimeout(()=>setSaveMsg(''),5000);
    }
  };

  const saveUname = async () => {
    if (!user||!unameIn.trim()) return;
    const n=unameIn.trim();
    try {
      await setDoc(doc(db,'users',user.uid),{username:n,email:user.email||'',updatedAt:new Date().toISOString()},{merge:true});
      setUname(n); setUnameIn(''); setShowUname(false);
      setSaveMsg('✅ ユーザー名設定完了');
      setTimeout(()=>setSaveMsg(''),2000);
    } catch(e){ setSaveMsg('❌ '+e.message); setTimeout(()=>setSaveMsg(''),4000); }
  };

  const loginGoogle = async()=>{
    try {
      setLoginErr('');
      const r=await signInWithPopup(auth,new GoogleAuthProvider());
      if (r.user.displayName) {
        await setDoc(doc(db,'users',r.user.uid),{username:r.user.displayName,email:r.user.email||'',updatedAt:new Date().toISOString()},{merge:true});
      }
    } catch(e){ setLoginErr('Googleログイン失敗: '+e.code); }
  };
  const loginEmail=async()=>{
    try { setLoginErr(''); if (!email||!password){setLoginErr('入力してください');return;} await signInWithEmailAndPassword(auth,email,password); }
    catch(e){ setLoginErr('メール/パスワードが違います'); }
  };
  const signupEmail=async()=>{
    try { setLoginErr(''); if (!email||!password){setLoginErr('入力してください');return;} if (password.length<6){setLoginErr('パスワードは6文字以上');return;} await createUserWithEmailAndPassword(auth,email,password); }
    catch(e){ setLoginErr(e.code==='auth/email-already-in-use'?'このメールは使用中':'作成失敗: '+e.code); }
  };
  const loginAnon=async()=>{ try { setLoginErr(''); await signInAnonymously(auth); } catch(e){ setLoginErr('失敗: '+e.code); } };
  const logout=async()=>{
    await save(false); await signOut(auth);
    setEnergy(0);setClickPow(1);setClicks(0);setGens(INIT_GENS);setBought([]);
    setUname('');setHi(0);setPresN(0);setPresB(1);setAchieved([]);setShowAcc(false);
  };

  const globalMulti = bought.reduce((m,id)=>{
    const u = UPGRADES.find(x=>x.id===id);
    return (u && u.type==='global') ? m*u.multi : m;
  }, 1);
  const genMulti = (genId) => bought.reduce((m,id)=>{
    const u = UPGRADES.find(x=>x.id===id);
    return (u && u.type==='gen' && u.genId===genId) ? m*u.multi : m;
  }, 1);

  const spawnParticles = (x, y, isCrit) => {
    const n = isCrit ? 12 : 5;
    const newParts = Array.from({length:n}, () => ({
      id: particleId.current++,
      x, y,
      dx: (Math.random()-0.5)*120,
      dy: -(Math.random()*80+40),
      color: isCrit ? ['#fbbf24','#f97316','#facc15'][Math.floor(Math.random()*3)] : ['#22d3ee','#a855f7','#e879f9'][Math.floor(Math.random()*3)]
    }));
    setParticles(p => [...p, ...newParts]);
    setTimeout(() => setParticles(p => p.filter(x => !newParts.includes(x))), 900);
  };

  const click=(e)=>{
    const isCrit = Math.random() < 0.05;
    const mult = isCrit ? 10 : 1;
    const gain = clickPow*presB*globalMulti*mult;
    setEnergy(v=>v+gain);
    setClicks(c=>c+1);
    setClickAnim(true);
    setTimeout(()=>setClickAnim(false),100);

    const rect = e?.currentTarget?.getBoundingClientRect();
    const x = rect ? rect.left + rect.width/2 : window.innerWidth/2;
    const y = rect ? rect.top + rect.height/2 : window.innerHeight/2;
    spawnParticles(x, y, isCrit);

    const fid = particleId.current++;
    setFloatNums(fs => [...fs, { id:fid, x, y, text:(isCrit?'CRIT! ':'+')+fmt(gain), crit:isCrit }]);
    setTimeout(()=>setFloatNums(fs=>fs.filter(f=>f.id!==fid)), 800);

    if (isCrit) { setCrit(true); sfx.crit(); setTimeout(()=>setCrit(false), 200); }
    else sfx.click();
  };

  const buyGen=g=>{
    const cnt=mode==='max'?Math.max(1,Math.floor(energy/g.cost)):mode;
    let cost=0,tc=g.cost;
    for(let i=0;i<cnt;i++){cost+=tc;tc=Math.floor(tc*1.15);}
    if(energy<cost){sfx.error();return;}
    setEnergy(e=>e-cost);
    setGens(gs=>gs.map(x=>x.id===g.id?{...x,owned:x.owned+cnt,cost:Math.floor(tc)}:x));
    sfx.buy();
  };
  const sellGen=g=>{
    const cnt=Math.min(mode==='max'?g.owned:mode,g.owned);
    if(cnt<=0){sfx.error();return;}
    setEnergy(e=>e+g.cost*cnt*0.5);
    setGens(gs=>gs.map(x=>x.id===g.id?{...x,owned:x.owned-cnt}:x));
    sfx.buy();
  };
  const buyUp=u=>{
    if(energy<u.cost||bought.includes(u.id)){sfx.error();return;}
    setEnergy(e=>e-u.cost);
    if (u.type==='click') setClickPow(p=>p*u.multi);
    setBought(b=>[...b,u.id]);
    sfx.buy();
  };

  const PRESTIGE_BONUSES = [
    { name:'エネルギーブースト', desc:'開始時に10,000エネルギー獲得', apply: () => setEnergy(e=>e+10000) },
    { name:'クリック力ブースト', desc:'クリック力が永続+1', apply: () => setClickPow(p=>p+1) },
    { name:'ボーナス倍率UP', desc:'プレステージボーナスが追加+0.25倍', apply: () => setPresB(b=>b+0.25) },
  ];
  const prestige=()=>{
    const nc=presN+1;
    const newBonus = 1+nc*0.5;
    setPresN(nc);setPresB(newBonus);
    setEnergy(0);setClickPow(1);setClicks(0);setGens(INIT_GENS);setBought([]);
    setShowPres(false);
    sfx.prestige();
    setSaveMsg(`⭐ プレステージ！×${newBonus.toFixed(1)}ボーナス！`);
    setTimeout(()=>setSaveMsg(''),4000);
    if (Math.random() < 0.3) {
      const bonus = PRESTIGE_BONUSES[Math.floor(Math.random()*PRESTIGE_BONUSES.length)];
      setTimeout(() => {
        bonus.apply();
        sfx.bonus();
        setPresBonusToast(bonus);
        setTimeout(()=>setPresBonusToast(null), 4500);
      }, 500);
    }
  };

  const tps=gens.reduce((s,g)=>s+g.production*g.owned*genMulti(g.id),0)*presB*globalMulti;
  const canPres=energy>=PRESTIGE_MIN;
  const dname=uname||user?.email||(user?.isAnonymous?'GUEST':'PLAYER');

  const ClickButton = ({ size }) => (
    <button
      onClick={click}
      className={`transition-all duration-100 active:scale-95 hover:scale-105 flex items-center justify-center flex-col rounded-full ${clickAnim?'scale-110 brightness-125':''} ${crit?'ring-4 ring-yellow-300':''}`}
      style={{
        width: size, height: size,
        background: crit ? 'radial-gradient(circle at 35% 35%, #fde047, #f97316, #dc2626)' : 'radial-gradient(circle at 35% 35%, #c084fc, #7c3aed, #0891b2)',
        boxShadow:clickAnim?'0 0 80px rgba(168,85,247,1), inset 0 0 40px rgba(255,255,255,0.1)':'0 0 50px rgba(168,85,247,0.7), inset 0 0 30px rgba(255,255,255,0.05)',
      }}
    >
      <Zap className={`w-16 h-16 mb-1 ${clickAnim?'animate-ping':'animate-pulse'}`}/>
      <div className="text-lg font-black" style={{fontFamily:'"Orbitron",monospace'}}>GENERATE</div>
      <div className="text-sm mt-1">+{fmt(clickPow*presB*globalMulti)}/クリック</div>
    </button>
  );

  const ShopPanel = () => (
    <div className="flex flex-col bg-black/40 backdrop-blur-md border-2 border-fuchsia-500/50 rounded-2xl p-3 flex-1 overflow-hidden min-h-0">
      <div className="flex gap-1 mb-2 flex-shrink-0">
        {[['buy','購入',ShoppingCart],['sell','売却',TrendingUp],['upgrade','UP',Zap]].map(([t,label,Icon]) => (
          <button key={t} onClick={() => setTab(t)} className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-bold transition-all ${tab===t?'bg-fuchsia-600 text-white':'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>
            <Icon className="w-3 h-3"/>{label}
          </button>
        ))}
      </div>
      {tab!=='upgrade' && (
        <div className="flex gap-1 mb-2 flex-shrink-0">
          {[1,10,100,'max'].map(n => (
            <button key={n} onClick={() => setMode(n)} className={`flex-1 py-1 rounded text-xs font-bold transition-all ${mode===n?'bg-cyan-600 text-white':'bg-gray-800 text-gray-400 hover:bg-gray-700'}`}>
              {n==='max'?'MAX':`x${n}`}
            </button>
          ))}
        </div>
      )}
      {tab!=='upgrade' && (
        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          {gens.map(g=>{
            const Icon=ICONS[g.icon]||Zap;
            const cnt=mode==='max'?Math.max(1,Math.floor(energy/g.cost)):mode;
            let cost=0,tc=g.cost;
            for(let i=0;i<cnt;i++){cost+=tc;tc=Math.floor(tc*1.15);}
            const sellCnt=Math.min(mode==='max'?g.owned:mode,g.owned);
            const canDo=tab==='buy'?energy>=cost:g.owned>0;
            return (
              <button key={g.id} onClick={()=>tab==='buy'?buyGen(g):sellGen(g)} disabled={!canDo}
                className={`w-full p-2 rounded-xl border transition-all text-left ${canDo?'border-fuchsia-500/70 bg-purple-900/40 hover:bg-purple-900/60':'border-gray-700/40 bg-gray-900/20 opacity-40 cursor-not-allowed'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon className={`w-4 h-4 ${g.owned>0?'text-cyan-400':'text-gray-500'}`}/>
                    <div>
                      <div className="text-xs font-bold" style={{fontFamily:'"Orbitron",monospace'}}>{g.name}</div>
                      <div className="text-xs text-gray-400">+{g.production}/秒</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className={`text-sm font-bold ${tab==='sell'?'text-green-400':'text-yellow-400'}`}>{tab==='buy'?fmt(cost):fmt(g.cost*sellCnt*0.5)}</div>
                    <div className="text-xs text-gray-400">所有: {g.owned}</div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
      {tab==='upgrade' && (
        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {UPGRADES.map(u=>{
            const done=bought.includes(u.id);
            const ok=energy>=u.cost&&!done;
            const label = u.type==='click' ? `クリック力 ×${u.multi}`
              : u.type==='global' ? `全生産量 ×${u.multi}`
              : `${INIT_GENS.find(gg=>gg.id===u.genId)?.name||''} 生産 ×${u.multi}`;
            const badgeColor = u.type==='click' ? 'text-cyan-400' : u.type==='global' ? 'text-fuchsia-400' : 'text-green-400';
            return (
              <button key={u.id} onClick={()=>buyUp(u)} disabled={!ok}
                className={`w-full p-3 rounded-xl border-2 transition-all ${done?'border-green-500/50 bg-green-900/20':ok?'border-yellow-500/70 bg-yellow-900/30 hover:border-yellow-400':'border-gray-700/50 bg-gray-900/30 opacity-40 cursor-not-allowed'}`}>
                <div className="flex justify-between items-center">
                  <div>
                    <div className="font-bold text-sm" style={{fontFamily:'"Orbitron",monospace'}}>{u.name}</div>
                    <div className={`text-xs ${badgeColor}`}>{label}</div>
                  </div>
                  {done?<div className="text-green-400 font-bold text-sm">✓ 購入済</div>:<div className="text-yellow-400 font-bold">{fmt(u.cost)}</div>}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="h-screen w-screen overflow-hidden flex flex-col bg-gradient-to-br from-slate-950 via-purple-950 to-slate-950 text-white relative">
      <div className="absolute inset-0 opacity-5 pointer-events-none" style={{backgroundImage:'linear-gradient(#00ffff 1px,transparent 1px),linear-gradient(90deg,#00ffff 1px,transparent 1px)',backgroundSize:'40px 40px'}}/>

      {showLogin && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-sm p-4">
          <div className="bg-gradient-to-br from-slate-900 to-purple-900 border-4 border-cyan-500 rounded-2xl p-6 max-w-sm w-full">
            <h2 className="text-3xl font-black mb-1 text-center" style={{fontFamily:'"Orbitron",monospace',textShadow:'0 0 20px #00ffff'}}>CYBER FACTORY</h2>
            <p className="text-center text-cyan-400 mb-5 text-xs">// ログインして開始 //</p>
            {loginMode==='select' && (
              <div className="space-y-3">
                <button onClick={loginGoogle} className="w-full px-6 py-3 bg-white text-gray-800 rounded-lg font-bold hover:bg-gray-100 transition-all flex items-center justify-center gap-2">
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
                    <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
                    <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
                    <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
                  </svg>
                  Googleでログイン
                </button>
                <button onClick={()=>setLoginMode('login')} className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-600 rounded-lg font-bold hover:opacity-90">メールでログイン</button>
                <button onClick={()=>setLoginMode('signup')} className="w-full px-6 py-3 bg-gradient-to-r from-cyan-600 to-blue-600 rounded-lg font-bold hover:opacity-90">新規アカウント作成</button>
                <div className="relative my-2"><div className="absolute inset-0 flex items-center"><div className="w-full border-t border-gray-600"/></div><div className="relative flex justify-center text-xs"><span className="px-2 bg-slate-900 text-gray-400">または</span></div></div>
                <button onClick={loginAnon} className="w-full px-6 py-3 bg-gray-700 rounded-lg font-bold hover:bg-gray-600">ゲストとしてプレイ</button>
                {loginErr && <div className="px-4 py-2 bg-red-900/50 border border-red-500 rounded text-red-300 text-sm">{loginErr}</div>}
              </div>
            )}
            {(loginMode==='login'||loginMode==='signup') && (
              <div className="space-y-3">
                <input type="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="メールアドレス" className="w-full px-4 py-3 bg-black/50 border-2 border-cyan-500/50 rounded-lg text-white focus:outline-none focus:border-cyan-400"/>
                <input type="password" value={password} onChange={e=>setPassword(e.target.value)} placeholder={loginMode==='signup'?'パスワード（6文字以上）':'パスワード'} className="w-full px-4 py-3 bg-black/50 border-2 border-cyan-500/50 rounded-lg text-white focus:outline-none focus:border-cyan-400" onKeyDown={e=>e.key==='Enter'&&(loginMode==='login'?loginEmail():signupEmail())}/>
                {loginErr && <div className="px-4 py-2 bg-red-900/50 border border-red-500 rounded text-red-300 text-sm">{loginErr}</div>}
                <button onClick={loginMode==='login'?loginEmail:signupEmail} className="w-full px-6 py-3 bg-gradient-to-r from-purple-600 to-fuchsia-600 rounded-lg font-bold hover:opacity-90">{loginMode==='login'?'ログイン':'アカウント作成'}</button>
                <button onClick={()=>{setLoginMode('select');setLoginErr('');}} className="w-full px-6 py-3 bg-gray-700 rounded-lg font-bold hover:bg-gray-600">戻る</button>
              </div>
            )}
          </div>
        </div>
      )}

      {showUname && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-gradient-to-br from-slate-900 to-purple-900 border-4 border-cyan-500 rounded-2xl p-6 max-w-sm w-full">
            <h2 className="text-xl font-black mb-4 text-center" style={{fontFamily:'"Orbitron",monospace'}}>ユーザー名を設定</h2>
            <input type="text" value={unameIn} onChange={e=>setUnameIn(e.target.value)} placeholder="ユーザー名（20文字以内）" maxLength={20} autoFocus className="w-full px-4 py-3 bg-black/50 border-2 border-cyan-500/50 rounded-lg text-white mb-4 focus:outline-none focus:border-cyan-400" onKeyDown={e=>e.key==='Enter'&&saveUname()}/>
            <div className="flex gap-3">
              <button onClick={saveUname} className="flex-1 py-3 bg-gradient-to-r from-cyan-600 to-purple-600 rounded-lg font-bold hover:opacity-90">設定</button>
              <button onClick={()=>{setShowUname(false);setUnameIn('');}} className="flex-1 py-3 bg-gray-700 rounded-lg font-bold hover:bg-gray-600">キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {showLb && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-gradient-to-br from-slate-900 to-purple-900 border-4 border-yellow-500 rounded-2xl p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-black" style={{fontFamily:'"Orbitron",monospace',textShadow:'0 0 20px #ffff00'}}><Trophy className="inline mr-2 w-7 h-7"/>RANKING</h2>
              <button onClick={()=>setShowLb(false)} className="text-2xl hover:text-red-400">✕</button>
            </div>
            {user?.isAnonymous && <div className="mb-3 px-4 py-2 bg-yellow-900/50 border border-yellow-500 rounded text-yellow-300 text-sm">⚠️ ランキング参加はGoogle/メールログイン必須</div>}
            <div className="space-y-2">
              {lb.length===0?<p className="text-center text-gray-400 py-8">まだランキングがありません</p>
              :lb.map((l,i)=>(
                <div key={l.id} className={`p-3 rounded-xl border-2 flex items-center justify-between ${l.id===user?.uid?'border-fuchsia-500 bg-fuchsia-900/30':'border-yellow-500/30 bg-black/30'}`}>
                  <div className="flex items-center gap-3">
                    <span className={`text-lg font-black ${i===0?'text-yellow-400':i===1?'text-gray-300':i===2?'text-orange-400':'text-gray-500'}`}>{i===0?'👑':`#${i+1}`}</span>
                    <div><div className="font-bold text-sm" style={{fontFamily:'"Orbitron",monospace'}}>{l.username}</div>{l.id===user?.uid&&<div className="text-xs text-cyan-400">あなた</div>}</div>
                  </div>
                  <div className="font-black text-yellow-400">{fmt(l.highScore)}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {showPres && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-gradient-to-br from-slate-900 to-yellow-900 border-4 border-yellow-400 rounded-2xl p-6 max-w-sm w-full text-center">
            <Star className="w-14 h-14 text-yellow-400 mx-auto mb-3 animate-pulse"/>
            <h2 className="text-2xl font-black mb-2" style={{fontFamily:'"Orbitron",monospace'}}>PRESTIGE!</h2>
            <p className="text-gray-300 text-sm mb-2">リセットして<span className="text-yellow-400 font-bold">×{(1+(presN+1)*0.5).toFixed(1)} 永久ボーナス</span>獲得！</p>
            <p className="text-gray-500 text-xs mb-4">✨ 稀に特別なボーナス特典もあります</p>
            <div className="flex gap-3">
              <button onClick={prestige} className="flex-1 py-3 bg-yellow-500 text-black rounded-lg font-black hover:bg-yellow-400">実行！</button>
              <button onClick={()=>setShowPres(false)} className="flex-1 py-3 bg-gray-700 rounded-lg font-bold hover:bg-gray-600">キャンセル</button>
            </div>
          </div>
        </div>
      )}

      {showAch && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-gradient-to-br from-slate-900 to-purple-900 border-4 border-cyan-500 rounded-2xl p-6 max-w-lg w-full max-h-[80vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-2xl font-black" style={{fontFamily:'"Orbitron",monospace',textShadow:'0 0 20px #00ffff'}}><Award className="inline mr-2 w-7 h-7"/>実績 ({achieved.length}/{ACHIEVEMENTS.length})</h2>
              <button onClick={()=>setShowAch(false)} className="text-2xl hover:text-red-400">✕</button>
            </div>
            <div className="space-y-2">
              {ACHIEVEMENTS.map(a=>{
                const Icon = ICONS[a.icon]||Award;
                const done = achieved.includes(a.id);
                return (
                  <div key={a.id} className={`p-3 rounded-xl border-2 flex items-center gap-3 ${done?'border-cyan-500 bg-cyan-900/30':'border-gray-700/50 bg-black/20 opacity-60'}`}>
                    <Icon className={`w-6 h-6 flex-shrink-0 ${done?'text-cyan-400':'text-gray-600'}`}/>
                    <div className="flex-1">
                      <div className="font-bold text-sm" style={{fontFamily:'"Orbitron",monospace'}}>{a.name}</div>
                      <div className="text-xs text-gray-400">{a.desc}</div>
                    </div>
                    {done && <div className="text-cyan-400 text-lg">✓</div>}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {showAd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="bg-slate-900 border-2 border-gray-600 rounded-2xl p-5 max-w-xs w-full relative">
            <div className="absolute top-2 left-3 text-xs text-gray-500 bg-gray-800 px-2 py-0.5 rounded">広告</div>
            <button onClick={()=>adN<=0&&setShowAd(false)} className={`absolute top-2 right-2 w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold ${adN>0?'bg-gray-700 text-gray-400 cursor-not-allowed':'bg-red-600 text-white hover:bg-red-500 cursor-pointer'}`}>{adN>0?adN:'✕'}</button>
            <div className="text-center mt-4">
              <Zap className="w-10 h-10 text-cyan-400 mx-auto mb-2 animate-pulse"/>
              <div className="text-base font-black mb-3" style={{fontFamily:'"Orbitron",monospace'}}>ゲームを楽しんでいますか？</div>
              <div className="w-full h-16 bg-cyan-900/30 rounded-lg border border-cyan-500/30 flex items-center justify-center mb-3">
                <div className="text-cyan-400 text-xs font-mono">[ ADVERTISEMENT ]</div>
              </div>
              <a href="https://ko-fi.com/kanorastudio2025" target="_blank" rel="noopener noreferrer" className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-[#FF5E5B] hover:bg-[#ff4441] rounded-xl font-bold text-white text-sm mb-2">☕ Ko-fiでサポート</a>
              <div className="text-xs text-gray-500">{adN>0?`${adN}秒後に閉じられます`:'閉じることができます'}</div>
            </div>
          </div>
        </div>
      )}

      {showAcc && (
        <div className="fixed top-14 right-3 z-50 bg-slate-900 border-2 border-cyan-500/50 rounded-xl p-4 w-56 shadow-2xl">
          <button onClick={()=>setShowAcc(false)} className="absolute top-2 right-2 text-gray-500 hover:text-white text-sm">✕</button>
          <div className="text-xs text-gray-400 mb-3 truncate">{user?.email||'ゲストユーザー'}</div>
          <div className="space-y-2">
            <button onClick={()=>{setShowUname(true);setShowAcc(false);}} className="w-full px-3 py-2 bg-purple-700 hover:bg-purple-600 rounded-lg text-sm font-bold flex items-center gap-2"><Users className="w-4 h-4"/>ユーザー名を変更</button>
            <button onClick={()=>{window.open('https://kanoraid-studio.web.app','_blank');setShowAcc(false);}} className="w-full px-3 py-2 bg-cyan-700 hover:bg-cyan-600 rounded-lg text-sm font-bold flex items-center gap-2"><Settings className="w-4 h-4"/>アカウント管理</button>
            <button onClick={logout} className="w-full px-3 py-2 bg-red-700 hover:bg-red-600 rounded-lg text-sm font-bold flex items-center gap-2"><LogOut className="w-4 h-4"/>ログアウト</button>
          </div>
        </div>
      )}

      <header className="relative z-10 flex items-center justify-between px-3 md:px-4 py-2 border-b border-white/10 bg-black/20 backdrop-blur-sm flex-shrink-0">
        <div className="min-w-0">
          <h1 className="text-base md:text-xl font-black tracking-wider truncate" style={{fontFamily:'"Orbitron",monospace',textShadow:'0 0 15px #00ffff'}}>CYBER FACTORY</h1>
          <div className="text-xs text-fuchsia-400 truncate">
            {dname}{presN>0&&<span className="ml-1 text-yellow-400">⭐×{presN} (×{presB.toFixed(1)})</span>}
          </div>
        </div>
        {saveMsg && !isMobile && <div className="text-sm text-green-400 font-bold px-2">{saveMsg}</div>}
        <div className="flex gap-1 md:gap-2 flex-shrink-0">
          <button onClick={()=>setSoundOn(s=>!s)} className="p-1.5 md:p-2 bg-black/60 border border-cyan-500/50 rounded-lg hover:border-cyan-400 transition-all">{soundOn?<Volume2 className="w-4 h-4 md:w-5 md:h-5 text-cyan-400"/>:<VolumeX className="w-4 h-4 md:w-5 md:h-5 text-gray-500"/>}</button>
          <button onClick={()=>setShowAch(true)} className="p-1.5 md:p-2 bg-black/60 border border-cyan-500/50 rounded-lg hover:border-cyan-400 transition-all relative">
            <Award className="w-4 h-4 md:w-5 md:h-5 text-cyan-400"/>
            {achieved.length>0 && <span className="absolute -top-1 -right-1 bg-cyan-500 text-black text-[10px] font-bold rounded-full w-4 h-4 flex items-center justify-center">{achieved.length}</span>}
          </button>
          <button onClick={()=>setShowLb(true)} className="p-1.5 md:p-2 bg-black/60 border border-yellow-500/50 rounded-lg hover:border-yellow-400 transition-all"><Trophy className="w-4 h-4 md:w-5 md:h-5 text-yellow-400"/></button>
          <button onClick={()=>save(true)} className="p-1.5 md:p-2 bg-black/60 border border-green-500/50 rounded-lg hover:border-green-400 transition-all"><Save className="w-4 h-4 md:w-5 md:h-5 text-green-400"/></button>
          {canPres && <button onClick={()=>setShowPres(true)} className="p-1.5 md:p-2 bg-yellow-500/20 border border-yellow-400 rounded-lg animate-pulse"><Star className="w-4 h-4 md:w-5 md:h-5 text-yellow-400"/></button>}
          <button onClick={()=>setShowAcc(s=>!s)} className="p-1.5 md:p-2 bg-black/60 border border-fuchsia-500/50 rounded-lg hover:border-fuchsia-400 transition-all"><Users className="w-4 h-4 md:w-5 md:h-5 text-fuchsia-400"/></button>
        </div>
      </header>
      {saveMsg && isMobile && <div className="relative z-10 text-center text-xs text-green-400 font-bold py-1 bg-black/30">{saveMsg}</div>}

      {achToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-cyan-600 to-purple-600 border-2 border-cyan-300 rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3 animate-bounce-in max-w-[90vw]">
          <Award className="w-7 h-7 text-white flex-shrink-0"/>
          <div>
            <div className="text-xs text-cyan-100">実績解除！</div>
            <div className="font-black text-white text-sm" style={{fontFamily:'"Orbitron",monospace'}}>{achToast.name}</div>
          </div>
        </div>
      )}

      {presBonusToast && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-gradient-to-r from-yellow-500 to-orange-500 border-2 border-yellow-200 rounded-xl px-4 py-3 shadow-2xl flex items-center gap-3 max-w-[90vw]">
          <Gift className="w-7 h-7 text-white animate-bounce flex-shrink-0"/>
          <div>
            <div className="text-xs text-yellow-100">✨ 特典ゲット！</div>
            <div className="font-black text-white text-sm" style={{fontFamily:'"Orbitron",monospace'}}>{presBonusToast.name}</div>
            <div className="text-xs text-yellow-100">{presBonusToast.desc}</div>
          </div>
        </div>
      )}

      {floatNums.map(f => (
        <div key={f.id} className={`fixed z-40 pointer-events-none font-black text-lg animate-float-up ${f.crit?'text-yellow-400 text-2xl':'text-cyan-300'}`}
          style={{ left: f.x, top: f.y, transform:'translate(-50%,-50%)', textShadow:'0 0 10px currentColor' }}>
          {f.text}
        </div>
      ))}
      {particles.map(p => (
        <div key={p.id} className="fixed z-40 pointer-events-none rounded-full animate-particle"
          style={{ left:p.x, top:p.y, width:6, height:6, background:p.color, boxShadow:`0 0 8px ${p.color}`,
            '--dx':`${p.dx}px`, '--dy':`${p.dy}px` }}/>
      ))}

      {!isMobile ? (
        <div className="relative z-10 flex flex-1 overflow-hidden gap-3 p-3 min-h-0">
          <div className="flex flex-col bg-black/40 backdrop-blur-md border-2 border-cyan-500/50 rounded-2xl p-4 w-[45%] flex-shrink-0 min-h-0">
            <div className="text-center mb-2 flex-shrink-0">
              <div className="text-xs tracking-widest text-cyan-400">TOTAL ENERGY</div>
              <div className={`text-4xl font-black my-1 transition-transform ${crit?'scale-110':''}`} style={{fontFamily:'"Orbitron",monospace',textShadow: crit ? '0 0 20px #fbbf24' : '0 0 10px #00ffff'}}>{fmt(energy)}</div>
              <div className="text-sm text-fuchsia-400">+{fmt(tps)}/秒{globalMulti>1 && <span className="text-cyan-400"> ×{globalMulti.toFixed(2)}</span>}</div>
              <div className="text-xs text-gray-400">クリック: {clicks.toLocaleString()} | HI: {fmt(hi)}</div>
            </div>
            <div className="flex-1 flex items-center justify-center min-h-0">
              <ClickButton size="min(calc(100% - 16px), calc(100vh - 280px))" />
            </div>
          </div>
          <ShopPanel />
        </div>
      ) : (
        <div className="relative z-10 flex flex-col flex-1 overflow-hidden min-h-0">
          {mobilePane==='click' ? (
            <div className="flex flex-col flex-1 p-3 min-h-0">
              <div className="text-center mb-2 flex-shrink-0">
                <div className="text-xs tracking-widest text-cyan-400">TOTAL ENERGY</div>
                <div className={`text-3xl font-black my-1 transition-transform ${crit?'scale-110':''}`} style={{fontFamily:'"Orbitron",monospace',textShadow: crit ? '0 0 20px #fbbf24' : '0 0 10px #00ffff'}}>{fmt(energy)}</div>
                <div className="text-sm text-fuchsia-400">+{fmt(tps)}/秒{globalMulti>1 && <span className="text-cyan-400"> ×{globalMulti.toFixed(2)}</span>}</div>
                <div className="text-xs text-gray-400">クリック: {clicks.toLocaleString()} | HI: {fmt(hi)}</div>
              </div>
              <div className="flex-1 flex items-center justify-center min-h-0">
                <ClickButton size="min(70vw, calc(100vh - 320px))" />
              </div>
            </div>
          ) : (
            <div className="flex flex-col flex-1 p-3 min-h-0">
              <ShopPanel />
            </div>
          )}
          <div className="flex-shrink-0 flex border-t border-white/10 bg-black/40 backdrop-blur-md">
            <button onClick={()=>setMobilePane('click')} className={`flex-1 py-3 flex flex-col items-center gap-1 ${mobilePane==='click'?'text-cyan-400 bg-cyan-500/10':'text-gray-500'}`}>
              <Zap className="w-5 h-5"/>
              <span className="text-xs font-bold">クリック</span>
            </button>
            <button onClick={()=>setMobilePane('shop')} className={`flex-1 py-3 flex flex-col items-center gap-1 ${mobilePane==='shop'?'text-fuchsia-400 bg-fuchsia-500/10':'text-gray-500'}`}>
              <ShoppingCart className="w-5 h-5"/>
              <span className="text-xs font-bold">ショップ</span>
            </button>
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Orbitron:wght@400;700;900&family=Share+Tech+Mono&display=swap');
        @keyframes float-up {
          0% { opacity: 1; transform: translate(-50%,-50%) scale(0.8); }
          20% { transform: translate(-50%,-70%) scale(1.2); }
          100% { opacity: 0; transform: translate(-50%,-160%) scale(1); }
        }
        .animate-float-up { animation: float-up 0.8s ease-out forwards; }
        @keyframes particle-move {
          0% { opacity: 1; transform: translate(0,0) scale(1); }
          100% { opacity: 0; transform: translate(var(--dx), var(--dy)) scale(0.3); }
        }
        .animate-particle { animation: particle-move 0.8s ease-out forwards; }
        @keyframes bounce-in {
          0% { opacity: 0; transform: translate(-50%,-30px) scale(0.7); }
          60% { opacity: 1; transform: translate(-50%,4px) scale(1.05); }
          100% { opacity: 1; transform: translate(-50%,0) scale(1); }
        }
        .animate-bounce-in { animation: bounce-in 0.4s ease-out forwards; }
      `}</style>
    </div>
  );
}
