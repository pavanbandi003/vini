import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, AppState, ImageBackground, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { LinearGradient } from 'expo-linear-gradient';
import * as Speech from 'expo-speech';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Story, categories, cities, selectStories, stories } from './src/model';
import { SwipePager } from './src/SwipePager';
import ViniWelcome from './src/ViniWelcome';
import {
  processAuthCallback,
  sendPasswordReset,
  signInWithEmail,
  signInWithProvider,
  signUpWithEmail,
  supabase,
  updatePassword,
} from './src/supabase';
const C = { bg: '#101410', panel: '#1c221c', line: '#30382e', muted: '#9ba594', text: '#f4f5ed', lime: '#d0fa76' };
type Icon = React.ComponentProps<typeof Ionicons>['name'];
type NewsApiArticle = {
 title?:string;
 description?:string|null;
 url?:string;
 source?:{name?:string|null}|null;
};
type NewsPageResponse = {
 articles:NewsApiArticle[];
 hasMore?:boolean;
 warnings?:string[];
};
function newsApiCategory(category:string){return category==='For you'?'general':category==='Culture'?'entertainment':category.toLowerCase();}
function toLiveStory(article:NewsApiArticle,category:string):Story{
 const section=category==='general'?'For you':category==='entertainment'?'Culture':category[0].toUpperCase()+category.slice(1);
 const color:Record<string,string>={general:'#9ccbbd',business:'#f9c88a',entertainment:'#f3a4cf',science:'#8fb7ff',sports:'#ffae93',technology:'#b8a5ff'};
 const art:Record<string,string>={general:'culture',business:'money',entertainment:'culture',science:'space',sports:'sports',technology:'ai'};
 const source=article.source?.name?.trim()||'News source';
 const url=article.url!;
 return {
  id:`news:${url}`,
  category:section,
  kicker:`LIVE NEWS • ${source.toUpperCase()}`,
  title:article.title!.trim(),
  summary:article.description?.trim()||'Open the publisher’s article for more details.',
  context:`This headline and publisher description are supplied by NewsAPI.org. Open the original article from ${source} for its full reporting.`,
  source,
  url,
  read:'Live',
  art:art[category]||'culture',
  color:color[category]||'#9ccbbd',
  feedCategory:category,
 };
}
function Glyph({name, color=C.text, size=22}: {name: Icon; color?:string; size?:number}) { return <Ionicons name={name} size={size} color={color}/>; }
function Button({label, icon, onPress, primary=false, disabled=false}: {label:string;icon?:Icon;onPress:()=>void;primary?:boolean;disabled?:boolean}) {return <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,primary&&s.primary, {opacity:disabled?.5:pressed?.7:1}]}>{icon&&<Glyph name={icon} size={18} color={primary?C.bg:C.text}/>}<Text style={[s.buttonText,primary&&{color:C.bg}]}>{label}</Text></Pressable>}
function Art({story, compact=false}: {story:Story;compact?:boolean}) {
 if(story.art==='city') return <ImageBackground source={require('./assets/chicago.jpg')} style={s.art} resizeMode="cover"><LinearGradient colors={['transparent','#101410']} style={StyleSheet.absoluteFill}/><View style={s.imageTag}><Glyph name="location-outline" size={13}/><Text style={s.imageTagText}>CHICAGO, ILLINOIS</Text></View></ImageBackground>;
 const icons:Record<string,Icon>={ai:'sparkles',money:'trending-up',space:'planet',sports:'basketball',culture:'musical-notes'};
 return <LinearGradient colors={[story.color || '#8fb7ff', '#202a25']} style={[s.art,{alignItems:'center',justifyContent:'center',overflow:'hidden'}]}><View style={[s.orbit,{width:compact?140:250,height:compact?140:250}]}/><View style={[s.orbit,{width:compact?200:340,height:compact?200:340,transform:[{rotate:'35deg'}]}]}/><Glyph name={icons[story.art]||'newspaper'} color="#17231c" size={compact?48:104}/><Text style={s.artCaption}>A LITTLE CONTEXT. A BIGGER PICTURE.</Text><LinearGradient colors={['transparent','#101410']} style={StyleSheet.absoluteFill}/></LinearGradient>
}
function AppContent({onSignOut}:{onSignOut?:()=>void}){
 const {width}=useWindowDimensions(); const wide=width>920;
 const [sidebarVisible,setSidebarVisible]=useState(true);
 const [tab,setTab]=useState('Today'); const [category,setCategory]=useState('For you'); const [city,setCity]=useState('Chicago, IL'); const [saved,setSaved]=useState<string[]>([]); const [ready,setReady]=useState(false); const [notice,setNotice]=useState(''); const [query,setQuery]=useState(''); const [feedHeight,setFeedHeight]=useState(650); const [index,setIndex]=useState(0); const [detail,setDetail]=useState<Story|null>(null); const [sheet,setSheet]=useState<'city'|'about'|null>(null); const [aiStory,setAiStory]=useState<Story|null>(null); const [answer,setAnswer]=useState(''); const [question,setQuestion]=useState(''); const [busy,setBusy]=useState(false); const [speaking,setSpeaking]=useState<string|null>(null);
 const requestNumber=useRef(0); const api=process.env.EXPO_PUBLIC_API_URL;
 const [liveStories,setLiveStories]=useState<Story[]>([]);
 const [newsStatus,setNewsStatus]=useState<{category:string;state:'live'|'error';message?:string;page?:number;hasMore?:boolean;loadingMore?:boolean}|null>(null);
 const newsGeneration=useRef(0);
 const newsPageRequests=useRef(new Set<string>());
 const newsRefreshAt=useRef(new Map<string,number>());
 useEffect(()=>{(async()=>{try {const v=await AsyncStorage.getItem('vini:v1');if(v){const p=JSON.parse(v);if(Array.isArray(p.saved))setSaved(p.saved.filter((id:unknown)=>typeof id==='string'&&stories.some(s=>s.id===id)));if(cities.includes(p.city))setCity(p.city);}}catch{setNotice('Your preferences could not be loaded.');}finally{setReady(true)}})();const sub=AppState.addEventListener('change',state=>{if(state!=='active'){Speech.stop();setSpeaking(null)}});return()=>{Speech.stop();sub.remove()};},[]);
 useEffect(()=>{if(ready)AsyncStorage.setItem('vini:v1',JSON.stringify({saved,city})).catch(()=>setNotice('Could not save preferences on this device.'));},[saved,city,ready]);
 useEffect(()=>{if(notice){const t=setTimeout(()=>setNotice(''),3500);return()=>clearTimeout(t)}},[notice]);
 useEffect(()=>{
  if(tab!=='Today'||category==='Local')return;
  let active=true;
  const generation=++newsGeneration.current;
  const controller=new AbortController();
  const requestedCategory=newsApiCategory(category);
  const load=async()=>{
   try{
    if(!api)throw new Error('Set EXPO_PUBLIC_API_URL and configure NEWSAPI_API_KEY or NEWSDATA_API_KEY on the backend.');
    const response=await fetch(`${api.replace(/\/$/,'')}/news?category=${encodeURIComponent(requestedCategory)}&page=1`,{signal:controller.signal});
    const data:unknown=await response.json();
    if(!response.ok){
     const message=typeof data==='object'&&data!==null&&'error' in data&&typeof data.error==='string'?data.error:'The live news service is unavailable.';
     throw new Error(message);
    }
    if(typeof data!=='object'||data===null||!('articles' in data)||!Array.isArray(data.articles))throw new Error('The live news service returned an invalid response.');
    const newsPage=data as NewsPageResponse;
    const articles=newsPage.articles.filter((item):item is NewsApiArticle=>typeof item==='object'&&item!==null&&typeof item.title==='string'&&typeof item.url==='string'&&/^https?:\/\//.test(item.url));
    const mapped=articles.filter(article=>article.title!.trim()&&article.title!=='[Removed]').map(article=>toLiveStory(article,requestedCategory));
    if(!active||generation!==newsGeneration.current)return;
    setLiveStories(current=>[...current,...mapped.filter(item=>!current.some(story=>story.id===item.id))]);
    const warning=newsPage.warnings?.filter(item=>typeof item==='string').join(' ')||undefined;
    setNewsStatus(mapped.length?{category,state:'live',page:1,hasMore:newsPage.hasMore===true,message:warning}:{category,state:'error',message:warning||'No live headlines were returned. Showing illustrative stories.'});
   }catch(cause){
    if(!active||controller.signal.aborted||generation!==newsGeneration.current)return;
    setNewsStatus({category,state:'error',message:cause instanceof Error?cause.message:'Unable to retrieve live headlines.'});
   }
  };
  void load();
  return()=>{active=false;controller.abort();newsGeneration.current++;};
 },[api,category,tab]);
 const currentNewsStatus=newsStatus?.category===category?newsStatus:null;
 const activeLiveStories=category==='For you'?liveStories.filter(story=>story.feedCategory==='general'):liveStories;
 const feedStories=tab==='Saved'?[...stories,...liveStories]:currentNewsStatus?.state==='live'?activeLiveStories:stories;
 const availableStories=[...stories,...liveStories];
 const feed=selectStories(category,tab==='Saved',saved,city,query,feedStories);
 const visibleIndex=Math.max(0,Math.min(index,feed.length-1));
 const loadingMoreNews=tab==='Today'&&currentNewsStatus?.loadingMore===true;
 const newsPageMessage=tab==='Today'?currentNewsStatus?.message:undefined;
 function resetFeedPosition(){Speech.stop();setSpeaking(null);setIndex(0);}
 async function loadMoreNews(){
  const status=newsStatus;
  if(!api||tab!=='Today'||category==='Local'||status?.category!==category||status.state!=='live'||status.loadingMore)return;
  const requestedCategory=newsApiCategory(category);
  const refreshing=status.hasMore!==true;
  const nextPage=refreshing?1:(status.page||1)+1;
  const now=Date.now();
  const lastRefresh=newsRefreshAt.current.get(requestedCategory)||0;
  if(refreshing){
   setIndex(0);
   if(now-lastRefresh<120_000)return;
   newsRefreshAt.current.set(requestedCategory,now);
  }
  const requestKey=`${requestedCategory}:${nextPage}`;
  if(newsPageRequests.current.has(requestKey))return;
  newsPageRequests.current.add(requestKey);
  const generation=newsGeneration.current;
  setNewsStatus({...status,loadingMore:true,message:undefined});
  try{
   const response=await fetch(`${api.replace(/\/$/,'')}/news?category=${encodeURIComponent(requestedCategory)}&page=${nextPage}`);
   const data:unknown=await response.json();
   if(!response.ok){
    const message=typeof data==='object'&&data!==null&&'error' in data&&typeof data.error==='string'?data.error:'The live news service is unavailable.';
    throw new Error(message);
   }
   if(typeof data!=='object'||data===null||!('articles' in data)||!Array.isArray(data.articles))throw new Error('The live news service returned an invalid response.');
   if(generation!==newsGeneration.current)return;
   const newsPage=data as NewsPageResponse;
   const articles=newsPage.articles.filter((item):item is NewsApiArticle=>typeof item==='object'&&item!==null&&typeof item.title==='string'&&typeof item.url==='string'&&/^https?:\/\//.test(item.url));
   const mapped=articles.filter(article=>article.title!.trim()&&article.title!=='[Removed]').map(article=>toLiveStory(article,requestedCategory));
   setLiveStories(current=>[...current,...mapped.filter(item=>!current.some(story=>story.id===item.id))]);
   const warning=newsPage.warnings?.filter(item=>typeof item==='string').join(' ')||undefined;
   setNewsStatus({...status,page:nextPage,hasMore:newsPage.hasMore===true,loadingMore:false,message:warning});
  }catch(cause){
   if(generation===newsGeneration.current){
    setNewsStatus({...status,loadingMore:false,message:cause instanceof Error?cause.message:'Unable to retrieve more headlines.'});
    if(refreshing)setIndex(0);
   }
  }finally{
   newsPageRequests.current.delete(requestKey);
  }
 }
 function handleFeedEnd(){
  if(tab==='Today'&&category!=='Local'&&currentNewsStatus?.state==='live'){
   void loadMoreNews();
  }else{
   setIndex(0);
  }
 }
 function changeStory(next:number){
  Speech.stop();setSpeaking(null);
  setIndex(Math.max(0,Math.min(next,feed.length-1)));
  if(next>=feed.length-5)void loadMoreNews();
 }
 function changeCategory(next:string){resetFeedPosition();setCategory(next);}
 function changeQuery(next:string){resetFeedPosition();setQuery(next);}
 function bookmark(story:Story){const exists=saved.includes(story.id);setSaved(v=>exists?v.filter(id=>id!==story.id):[...v,story.id]);setNotice(exists?'Removed from saved stories':'Saved for a quieter moment');}
 async function listen(story:Story){await Speech.stop();if(speaking===story.id){setSpeaking(null);return}setSpeaking(story.id);Speech.speak(`Sample story. ${story.title} ${story.summary}`,{language:'en-US',rate:.95,onDone:()=>setSpeaking(null),onStopped:()=>setSpeaking(null),onError:()=>{setSpeaking(null);setNotice('Audio is unavailable on this device.')}});}
 function openAI(story:Story){requestNumber.current++;setBusy(false);setAiStory(story);setAnswer('');setQuestion('');Speech.stop();setSpeaking(null);}
 function closeAI(){requestNumber.current++;setAiStory(null);setBusy(false);}
 async function ask(){if(!question.trim()||!aiStory||busy)return;if(!api){setAnswer('Live AI is not connected in this prototype. Try a sample explanation below, or follow the setup guide to connect your own AI backend.');return}const req=++requestNumber.current;setBusy(true);setAnswer('');try{const res=await fetch(`${api.replace(/\/$/,'')}/ask`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({storyId:aiStory.id,question:question.trim()}),signal:AbortSignal.timeout(25000)});if(!res.ok)throw new Error('AI is temporarily unavailable. Please try again.');const data=await res.json();if(req===requestNumber.current)setAnswer(data.answer || 'No answer was returned.');}catch{if(req===requestNumber.current)setAnswer('Could not reach VINI AI. Check your connection and backend configuration.');}finally{if(req===requestNumber.current)setBusy(false)}}
 function navigate(next:string){resetFeedPosition();setTab(next);setCategory('For you');setQuery('');}
 async function share(story:Story){try{await Share.share({message:`VINI • Sample story\n${story.title}\n${story.summary}\nBackground resource: ${story.url}`})}catch{setNotice('Sharing is unavailable.')}}
 const source=(story:Story)=>Linking.openURL(story.url).catch(()=>setNotice('Could not open the source.'));
 return <SafeAreaView style={s.safe}><StatusBar style="light"/><View style={[s.shell,wide&&{flexDirection:'row'}]}>{wide&&sidebarVisible&&<View style={s.sidebar}><View style={s.sidebarHeader}><Text style={s.logo}>vini<Text style={{color:C.lime}}>.</Text></Text><Pressable accessibilityRole="button" accessibilityLabel="Hide sidebar" onPress={()=>setSidebarVisible(false)} style={s.sidebarToggle}><Glyph name="chevron-back" size={20}/></Pressable></View><Text style={s.sidebarTag}>A little news. A lot of clarity.</Text><View style={{height:50}}/>{(['Today','Discover','Saved'] as const).map((t,i)=><Pressable key={t} onPress={()=>navigate(t)} style={[s.sideNav,tab===t&&s.sideActive]}><Glyph name={(['albums-outline','compass-outline','bookmark-outline'] as Icon[])[i]} color={tab===t?C.lime:C.muted}/><Text style={[s.navText,tab===t&&{color:C.lime}]}>{t}</Text></Pressable>)}<View style={{flex:1}}/><View style={s.sidebarNote}><Glyph name="sparkles-outline" color={C.lime}/><Text style={s.noteHeading}>Stay informed.{'\n'}</Text><Text style={s.small}>Make sense of the story with Ask VINI.</Text></View><Pressable onPress={()=>setSheet('about')} style={s.sideNav}><Glyph name="information-circle-outline" size={18}/><Text style={s.small}>About this prototype</Text></Pressable></View>}
 <View style={s.main}><View style={s.header}><View style={s.headerTitle}><View style={s.headerTop}>{wide&&!sidebarVisible&&<Pressable accessibilityRole="button" accessibilityLabel="Show sidebar" onPress={()=>setSidebarVisible(true)} style={s.sidebarToggle}><Glyph name="menu" size={20}/></Pressable>}<Text style={wide?s.eyebrow:s.logo}>{wide?'YOUR DAILY PERSPECTIVE':'vini.'}</Text></View>{wide&&<Text style={s.pageTitle}>{tab==='Saved'?'Your reading room.':tab==='Discover'?'Follow your curiosity.':'Big stories. Clear perspective.'}</Text>}</View><Pressable accessibilityRole="button" accessibilityLabel="Choose your city" onPress={()=>setSheet('city')} style={s.location}><Glyph name="location-outline" color={C.lime} size={16}/><Text style={s.locationText}>{city.split(',')[0]}</Text><Glyph name="chevron-down" size={13}/></Pressable></View>
 {onSignOut&&<View style={{alignItems:'flex-end',paddingHorizontal:24}}><Pressable accessibilityRole="button" onPress={onSignOut} hitSlop={8}><Text style={s.small}>Sign out</Text></Pressable></View>}
 <View style={s.demoBar}><View style={s.dot}/><Text numberOfLines={2} style={s.demoText}>{tab==='Today'&&category!=='Local'?currentNewsStatus?.state==='live'?'LIVE NEWS  ·  Headlines from NewsAPI.org. Open the publisher for full reporting.':currentNewsStatus?.state==='error'?`SAMPLE NEWS  ·  ${currentNewsStatus.message} Showing illustrative stories.`:'LIVE NEWS  ·  Loading current US headlines…':'PROTOTYPE  ·  Illustrative stories, not live news'}</Text><Pressable onPress={()=>setSheet('about')} accessibilityLabel="Prototype information"><Glyph name="information-circle-outline" size={16} color={C.muted}/></Pressable></View>
 {tab==='Discover' ? (
  <ScrollView contentContainerStyle={s.discover}>
   <Text style={s.sectionTitle}>Find your next perspective.</Text>
   <View style={s.search}>
    <Glyph name="search-outline" color={C.muted}/>
    <TextInput accessibilityLabel="Search stories" placeholder="Search topics and stories" placeholderTextColor={C.muted} value={query} onChangeText={changeQuery} style={s.searchInput}/>
   </View>
   <Text style={s.eyebrow}>EXPLORE YOUR INTERESTS</Text>
   <View style={s.categoryGrid}>
    {categories.slice(1).map((cat,i)=><Pressable key={cat} style={s.topic} onPress={()=>{resetFeedPosition();setQuery('');setCategory(cat);setTab('Today')}}><Text style={{color:stories[i].color,fontSize:26}}>↗</Text><Text style={s.topicText}>{cat}</Text><Text style={s.small}>Explore stories</Text></Pressable>)}
   </View>
   <Text style={s.eyebrow}>{query?'SEARCH RESULTS':'THE SAMPLE COLLECTION'}</Text>
   {selectStories('For you',false,[],city,query,availableStories).map(story=><Pressable key={story.id} style={s.searchResult} onPress={()=>{resetFeedPosition();setQuery('');setCategory(story.category);setTab('Today')}}><View style={[s.resultDot,{backgroundColor:story.color}]}/><View style={{flex:1}}><Text style={s.kicker}>{story.category.toUpperCase()}</Text><Text style={s.resultTitle}>{story.title}</Text></View><Glyph name="arrow-forward" size={20}/></Pressable>)}
   {query&&selectStories('For you',false,[],city,query,availableStories).length===0&&<Text style={s.small}>No matching stories. Try another search.</Text>}
  </ScrollView>
 ) : (
  <>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} style={s.chipScroll} contentContainerStyle={s.chips}>
    {categories.map(cat=><Pressable key={cat} accessibilityRole="button" accessibilityState={{selected:category===cat}} onPress={()=>changeCategory(cat)} style={[s.chip,cat===category&&s.activeChip]}><Text style={[s.chipText,cat===category&&{color:C.bg}]}>{cat}</Text></Pressable>)}
   </ScrollView>
   <View style={s.readerRow}>
    <View style={s.feed} onLayout={e=>setFeedHeight(e.nativeEvent.layout.height)}>
     {feed.length ? (
      <SwipePager key={`${tab}-${category}-${city}-${feedHeight}`} items={feed} index={visibleIndex} onChange={changeStory} onReachEnd={handleFeedEnd} height={feedHeight}>
       {story=><View style={{height:feedHeight,paddingBottom:12}}>
        <View style={s.story}>
         <View style={{flex:1,overflow:'hidden'}}>
          <View style={{height:Math.max(85,Math.min(feedHeight*.25,240))}}>
           <Art story={story}/>
           <View style={s.storyBadge}><Text style={s.badgeText}>{story.category.toUpperCase()}</Text></View>
          </View>
          <View style={s.storyBody}>
           <View style={s.rowBetween}><Text style={s.kicker}>{story.kicker}</Text><Text style={s.small}>{story.read} read</Text></View>
           <Text numberOfLines={3} style={[s.headline,{fontSize:wide?34:feedHeight<520?24:28,lineHeight:wide?37:31}]}>{story.title}</Text>
           <Text numberOfLines={Math.max(2,Math.min(6,Math.floor((feedHeight-345)/23)))} style={s.summary}>{story.summary}</Text>
           <Pressable accessibilityRole="button" onPress={()=>setDetail(story)}><Text style={{color:C.lime,fontSize:12}}>Read full story ↗</Text></Pressable>
           <Pressable onPress={()=>source(story)} style={s.source}><Glyph name="link-outline" color={C.muted} size={14}/><Text style={s.sourceText}>Background: {story.source}</Text><Glyph name="open-outline" size={12} color={C.muted}/></Pressable>
          </View>
         </View>
         <View style={[s.actions,{marginHorizontal:20,marginBottom:14}]}>
          <Button label="Ask VINI" icon="sparkles" primary onPress={()=>openAI(story)}/>
          <Pressable style={s.iconButton} onPress={()=>listen(story)} accessibilityLabel={speaking===story.id?'Stop listening':'Listen to story'}><Glyph name={speaking===story.id?'stop-circle-outline':'headset-outline'} color={speaking===story.id?C.lime:C.text}/></Pressable>
          <Pressable style={s.iconButton} onPress={()=>bookmark(story)} accessibilityLabel={saved.includes(story.id)?'Unsave story':'Save story'}><Glyph name={saved.includes(story.id)?'bookmark':'bookmark-outline'} color={saved.includes(story.id)?C.lime:C.text}/></Pressable>
          <Pressable style={s.iconButton} onPress={()=>share(story)} accessibilityLabel="Share story"><Glyph name="share-outline"/></Pressable>
         </View>
        </View>
       </View>}
      </SwipePager>
     ) : (
      <View style={s.empty}>
       <Glyph name={tab==='Saved'?'bookmark-outline':'location-outline'} size={42} color={C.lime}/>
       <Text style={s.sectionTitle}>{tab==='Saved'?'Keep a little perspective.':'More local stories to come.'}</Text>
       <Text style={s.emptyText}>{tab==='Saved'?'Tap the bookmark on any story to save it here.':'This prototype has one Chicago local sample. Choose Chicago or explore national topics.'}</Text>
       <Button label={tab==='Saved'?'Explore stories':'Choose city'} onPress={()=>tab==='Saved'?navigate('Today'):setSheet('city')}/>
      </View>
     )}
    </View>
    {wide&&<View style={s.rail}>
     <View style={s.featureBox}><View style={s.rowBetween}><Text style={s.kicker}>MEET YOUR NEWS COMPANION</Text><Glyph name="sparkles" color={C.lime}/></View><Text style={s.featureTitle}>Less noise.{'\n'} More understanding.</Text><Text style={s.small}>The headline is just the beginning. Get the context behind the story.</Text><Button label="Try Ask VINI" icon="arrow-forward" onPress={()=>openAI(feed[visibleIndex]||stories[0])}/></View>
     <Text style={[s.eyebrow,{marginTop:30}]}>THE VINI WAY</Text>
     {[['01','Read in a moment','Short stories. Original sources.'],['02','Go a little deeper','Ask questions. Find the context.'],['03','Make it yours','Your city. Your interests.']].map(([n,t,d])=><View key={n} style={s.whyRow}><Text style={s.number}>{n}</Text><View style={{flex:1}}><Text style={s.whyTitle}>{t}</Text><Text style={s.small}>{d}</Text></View></View>)}
     <Text style={[s.small,{marginTop:28}]}>READ. LISTEN. UNDERSTAND.</Text>
    </View>}
   </View>
   {feed.length>0&&<View style={s.footerHint}>
    {loadingMoreNews?<View style={s.inline}><ActivityIndicator size="small" color={C.lime}/><Text style={s.small}>{currentNewsStatus?.hasMore===false?'Refreshing headlines…':'Loading more headlines…'}</Text></View>:<Text style={s.small}>{newsPageMessage||'Swipe left/up for next, right/down for previous'}</Text>}
   </View>}
  </>
 )}
 {!wide&&<View style={s.bottomNav}>{(['Today','Discover','Saved'] as const).map((t,i)=><Pressable accessibilityRole="tab" accessibilityState={{selected:tab===t}} key={t} onPress={()=>navigate(t)} style={s.bottomItem}><Glyph name={(['albums-outline','compass-outline','bookmark-outline'] as Icon[])[i]} color={tab===t?C.lime:C.muted}/><Text style={[s.bottomLabel,tab===t&&{color:C.lime}]}>{t}</Text></Pressable>)}</View>}</View></View>
 {!!notice&&<View style={s.toast}><Text style={{color:C.bg,fontWeight:'600'}}>{notice}</Text></View>}
 <Modal visible={!!detail} transparent animationType="fade" onRequestClose={()=>setDetail(null)}><View style={s.overlay}><View style={s.modal}><View style={s.rowBetween}><Text style={s.sectionTitle}>Full story</Text><Pressable accessibilityLabel="Close full story" onPress={()=>setDetail(null)} style={s.iconButton}><Glyph name="close"/></Pressable></View><ScrollView><Text style={s.aiTitle}>{detail?.title}</Text><Text style={s.summary}>{detail?.summary}</Text><Text style={[s.summary,{marginTop:16}]}>{detail?.context}</Text></ScrollView><Button label="Open background source" icon="open-outline" onPress={()=>detail&&source(detail)}/></View></View></Modal>
 <Modal visible={!!sheet} transparent animationType="fade" onRequestClose={()=>setSheet(null)}>
  <View style={s.overlay}><View style={s.modal}>
   <View style={s.rowBetween}><Text style={s.sectionTitle}>{sheet==='city'?'Your corner of the country.':'Welcome to VINI.'}</Text><Pressable accessibilityLabel="Close" onPress={()=>setSheet(null)} style={s.iconButton}><Glyph name="close"/></Pressable></View>
   {sheet==='city'?<>
    <Text style={s.small}>Choose your city. No location permission needed.</Text>
    <ScrollView>{cities.map(c=><Pressable key={c} style={s.cityRow} onPress={()=>{resetFeedPosition();setCity(c);setSheet(null)}}><Glyph name="location-outline" color={city===c?C.lime:C.muted}/><Text style={s.cityText}>{c}</Text>{city===c&&<Glyph name="checkmark" color={C.lime}/>}</Pressable>)}</ScrollView>
    <Text style={s.small}>Chicago has a local sample. Other cities show national samples until a news provider is connected.</Text>
   </>:<>
    <Text style={s.summary}>Read. Listen. Understand.</Text>
    <Text style={s.summary}>This first prototype uses original illustrative stories, not live reporting. Background links are reference resources, not citations for recent events.</Text>
    <Text style={s.summary}>Accounts use Supabase when configured. Passwords are managed by Supabase Auth; bookmarks and your city stay on this device. Audio uses your device&apos;s speech service. AI sample explanations are prewritten; custom questions need the included backend and your own API key.</Text>
    <Text style={s.small}>Live news ingestion, push notifications, and store releases are not enabled yet.</Text>
   </>}
  </View></View>
 </Modal>
 <Modal visible={!!aiStory} transparent animationType="slide" onRequestClose={closeAI}><KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.overlay}><View style={s.modal}><View style={s.rowBetween}><View style={s.inline}><Glyph name="sparkles" color={C.lime}/><Text style={s.sectionTitle}>Ask VINI</Text></View><Pressable accessibilityLabel="Close AI" onPress={closeAI} style={s.iconButton}><Glyph name="close"/></Pressable></View><Text style={s.aiMode}>{api?'AI • grounded in this sample story':'DEMO • prewritten sample explanations'}</Text><ScrollView style={{flexShrink:1}}><Text style={s.aiTitle}>{aiStory?.title}</Text><Text style={s.small}>Get a little more context.</Text><View style={{gap:10,marginVertical:18}}><Button label="Why does this matter?" onPress={()=>{requestNumber.current++;setBusy(false);setAnswer(aiStory?.why||'')}}/><Button label="Give me the background" onPress={()=>{requestNumber.current++;setBusy(false);setAnswer(aiStory?.context||'')}}/></View>{busy&&<ActivityIndicator color={C.lime} style={{margin:20}}/>}{!!answer&&<View style={s.answer}><Text style={s.summary}>{answer}</Text><Pressable style={s.source} onPress={()=>aiStory&&source(aiStory)}><Glyph name="link" size={14} color={C.lime}/><Text style={[s.sourceText,{color:C.lime}]}>{aiStory?.source} ↗</Text></Pressable></View>}</ScrollView><View style={s.questionRow}><TextInput accessibilityLabel="Ask a question" value={question} onChangeText={setQuestion} placeholder="What would you like to understand?" placeholderTextColor={C.muted} style={s.searchInput} maxLength={500} returnKeyType="send" onSubmitEditing={ask}/><Pressable accessibilityLabel="Send question" disabled={busy||!question.trim()} onPress={ask} style={[s.send,{opacity:busy||!question.trim()?.5:1}]}><Glyph name="arrow-up" color={C.bg}/></Pressable></View><Text style={s.disclaimer}>Check original sources. AI can make mistakes.</Text></View></KeyboardAvoidingView></Modal>
 </SafeAreaView>
}
// Text newlines stay native across Android, iOS and web.

const s=StyleSheet.create({
 safe:{flex:1,backgroundColor:C.bg},shell:{flex:1,width:'100%',maxWidth:1600,alignSelf:'center'},sidebar:{width:248,padding:30,borderRightWidth:1,borderColor:C.line},sidebarHeader:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},sidebarToggle:{width:40,height:40,alignItems:'center',justifyContent:'center',borderRadius:10,borderWidth:1,borderColor:C.line},logo:{fontSize:43,fontWeight:'900',letterSpacing:-3,color:C.text},sidebarTag:{fontSize:12,color:C.muted,marginTop:12},sideNav:{flexDirection:'row',gap:14,alignItems:'center',paddingVertical:17,paddingHorizontal:12,borderRadius:12},sideActive:{backgroundColor:'#232c1d'},navText:{fontSize:15,color:C.muted,fontWeight:'600'},sidebarNote:{padding:17,borderRadius:16,backgroundColor:C.panel,marginBottom:28,gap:12},noteHeading:{color:C.text,fontWeight:'600',fontSize:18},main:{flex:1,minWidth:0},header:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingHorizontal:24,paddingVertical:16},headerTitle:{flex:1},headerTop:{flexDirection:'row',alignItems:'center',gap:12},eyebrow:{fontSize:10,fontWeight:'700',letterSpacing:2,color:C.muted},pageTitle:{fontSize:27,color:C.text,fontWeight:'600',letterSpacing:-.8,marginTop:9},location:{flexDirection:'row',gap:7,alignItems:'center',borderWidth:1,borderColor:C.line,paddingHorizontal:12,paddingVertical:10,borderRadius:24},locationText:{fontSize:12,color:C.text},demoBar:{marginHorizontal:24,paddingVertical:9,flexDirection:'row',gap:8,alignItems:'center',borderBottomWidth:1,borderColor:C.line},dot:{height:5,width:5,borderRadius:3,backgroundColor:C.lime},demoText:{fontSize:9,color:C.muted,letterSpacing:.6,flex:1},chipScroll:{maxHeight:64,minHeight:60,flexGrow:0},chips:{paddingHorizontal:24,paddingVertical:14,gap:8},chip:{paddingHorizontal:17,paddingVertical:9,borderWidth:1,borderColor:C.line,borderRadius:24},activeChip:{backgroundColor:C.lime,borderColor:C.lime},chipText:{fontSize:12,fontWeight:'600',color:C.muted},readerRow:{flex:1,flexDirection:'row',paddingHorizontal:24,gap:30,minHeight:0},feed:{flex:1,minWidth:0},story:{flex:1,borderRadius:18,borderWidth:1,borderColor:C.line,overflow:'hidden',backgroundColor:C.bg},art:{width:'100%',height:'100%'},imageTag:{position:'absolute',top:18,right:16,flexDirection:'row',alignItems:'center',gap:5,backgroundColor:'#10141099',borderRadius:20,padding:8},imageTagText:{color:C.text,fontSize:8,letterSpacing:1},storyBadge:{position:'absolute',top:18,left:18,borderRadius:5,backgroundColor:C.lime,paddingVertical:6,paddingHorizontal:9},badgeText:{fontSize:9,fontWeight:'800',color:C.bg,letterSpacing:1},storyBody:{paddingHorizontal:20,paddingBottom:18,gap:12,flex:1},rowBetween:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},kicker:{fontSize:9,letterSpacing:1.5,color:C.lime,fontWeight:'700'},small:{fontSize:12,lineHeight:19,color:C.muted},headline:{fontWeight:'700',color:C.text,letterSpacing:-1.1,lineHeight:37},summary:{fontSize:14,lineHeight:23,color:'#bdc4b6'},source:{flexDirection:'row',alignItems:'center',gap:6,paddingVertical:5},sourceText:{color:C.muted,fontSize:10,flexShrink:1},actions:{flexDirection:'row',gap:7,alignItems:'center',marginTop:'auto',paddingTop:10,borderTopWidth:1,borderColor:C.line},button:{flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',paddingHorizontal:16,paddingVertical:12,borderRadius:10,borderWidth:1,borderColor:C.line},primary:{backgroundColor:C.lime,borderColor:C.lime,marginRight:'auto'},buttonText:{fontSize:12,fontWeight:'700',color:C.text},iconButton:{padding:10,alignItems:'center',justifyContent:'center',minWidth:42,minHeight:42},rail:{width:280,paddingTop:4},featureBox:{padding:20,backgroundColor:C.panel,borderRadius:18,gap:20,borderWidth:1,borderColor:C.line},featureTitle:{color:C.text,fontSize:26,fontWeight:'600',letterSpacing:-1,lineHeight:36},whyRow:{flexDirection:'row',gap:14,paddingVertical:19,borderBottomWidth:1,borderColor:C.line},number:{fontSize:11,color:C.lime,marginTop:3},whyTitle:{fontSize:14,color:C.text,fontWeight:'500',marginBottom:5},footerHint:{flexDirection:'row',justifyContent:'space-between',paddingHorizontal:28,paddingBottom:10,paddingTop:4},bottomNav:{flexDirection:'row',borderTopWidth:1,borderColor:C.line,paddingVertical:10},bottomItem:{flex:1,alignItems:'center',gap:5,padding:2},bottomLabel:{fontSize:10,fontWeight:'600',color:C.muted},orbit:{position:'absolute',borderWidth:1,borderColor:'#ffffff60',borderRadius:999,transform:[{scaleX:1.45},{rotate:'-35deg'}]},artCaption:{position:'absolute',bottom:38,fontSize:8,letterSpacing:2,color:'#fff'},discover:{padding:24,gap:20},sectionTitle:{fontSize:21,fontWeight:'600',color:C.text,letterSpacing:-.5,flexShrink:1},search:{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:C.panel,padding:15,borderRadius:12,borderWidth:1,borderColor:C.line},searchInput:{flex:1,minWidth:0,fontSize:13,color:C.text,paddingVertical:8},categoryGrid:{flexDirection:'row',flexWrap:'wrap',gap:12},topic:{width:'47%',backgroundColor:C.panel,borderRadius:14,padding:20,gap:8},topicText:{fontSize:18,fontWeight:'600',color:C.text},searchResult:{flexDirection:'row',alignItems:'center',gap:14,paddingVertical:15,borderBottomWidth:1,borderColor:C.line},resultDot:{width:38,height:48,borderRadius:8},resultTitle:{fontSize:15,color:C.text,lineHeight:22,marginTop:5},empty:{flex:1,alignItems:'center',justifyContent:'center',gap:20,padding:25},emptyText:{color:C.muted,fontSize:14,lineHeight:23,textAlign:'center'},overlay:{flex:1,backgroundColor:'#000000b3',justifyContent:'center',alignItems:'center',padding:20},modal:{backgroundColor:C.panel,borderWidth:1,borderColor:C.line,borderRadius:24,padding:24,width:'100%',maxWidth:540,maxHeight:'90%',gap:16},cityRow:{flexDirection:'row',alignItems:'center',gap:13,paddingVertical:17,borderBottomWidth:1,borderColor:C.line},cityText:{color:C.text,fontSize:15,flex:1},toast:{position:'absolute',bottom:88,alignSelf:'center',backgroundColor:C.lime,padding:14,borderRadius:12,maxWidth:'90%'},inline:{flexDirection:'row',alignItems:'center',gap:10},aiMode:{color:C.lime,fontSize:10,letterSpacing:.6},aiTitle:{fontSize:23,fontWeight:'600',color:C.text,lineHeight:29,marginBottom:12},answer:{backgroundColor:C.bg,padding:18,borderRadius:12,marginBottom:18},questionRow:{borderWidth:1,borderColor:C.line,borderRadius:14,padding:8,flexDirection:'row',alignItems:'center',gap:8},send:{backgroundColor:C.lime,padding:9,borderRadius:9},disclaimer:{fontSize:10,color:C.muted,textAlign:'center'}
});

export default function App() {
  const [showWelcome, setShowWelcome] = useState(true);
  const [checkingAuth, setCheckingAuth] = useState(!!supabase);
  const [hasSession, setHasSession] = useState(false);
  const [passwordRecovery, setPasswordRecovery] = useState(false);
  const [authMessage, setAuthMessage] = useState('');

  useEffect(() => {
    let active = true;
    const client = supabase;

    if (!client) {
      return () => {
        active = false;
      };
    }

    const { data: { subscription } } = client.auth.onAuthStateChange(
      (event, session) => {
        if (!active) return;
        setHasSession(!!session);
        if (event === 'PASSWORD_RECOVERY') {
          setPasswordRecovery(true);
          setShowWelcome(true);
        } else if (session) {
          setPasswordRecovery(false);
          setShowWelcome(false);
        } else if (event === 'SIGNED_OUT') {
          setPasswordRecovery(false);
          setShowWelcome(true);
        }
      }
    );

    void client.auth.getSession()
      .then(({ data, error }) => {
        if (error) throw error;
        if (!active) return;
        setHasSession(!!data.session);
        setShowWelcome(!data.session);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setAuthMessage(
          cause instanceof Error
            ? cause.message
            : 'Could not restore your sign-in session.'
        );
      })
      .finally(() => {
        if (active) setCheckingAuth(false);
      });

    const handleUrl = (url: string) => {
      void processAuthCallback(url).catch((cause: unknown) => {
        if (!active) return;
        setShowWelcome(true);
        setAuthMessage(
          cause instanceof Error
            ? cause.message
            : 'Could not complete the authentication link.'
        );
      });
    };

    const linkingSubscription = Linking.addEventListener('url', ({ url }) => {
      handleUrl(url);
    });
    void Linking.getInitialURL()
      .then((url) => {
        if (url) handleUrl(url);
      })
      .catch((cause: unknown) => {
        if (active) {
          setAuthMessage(
            cause instanceof Error
              ? cause.message
              : 'Could not read the authentication link.'
          );
        }
      });

    return () => {
      active = false;
      subscription.unsubscribe();
      linkingSubscription.remove();
    };
  }, []);

  async function saveNewPassword(password: string) {
    await updatePassword(password);
    setPasswordRecovery(false);
    setShowWelcome(false);
  }

  async function signOut() {
    if (!supabase) return;
    const { error } = await supabase.auth.signOut();
    if (error) Alert.alert('Could not sign out', error.message);
  }

  return (
    <SafeAreaProvider>
      {checkingAuth ? (
        <View style={{flex:1,backgroundColor:C.bg,alignItems:'center',justifyContent:'center'}}>
          <ActivityIndicator color={C.lime}/>
        </View>
      ) : showWelcome ? (
        <ViniWelcome
          onEmailSignIn={signInWithEmail}
          onSignUp={signUpWithEmail}
          onGoogleSignIn={() => signInWithProvider('google')}
          onAppleSignIn={() => signInWithProvider('apple')}
          onForgotPassword={sendPasswordReset}
          onPasswordRecovery={saveNewPassword}
          passwordRecovery={passwordRecovery}
          initialMessage={authMessage}
          onExplore={() => setShowWelcome(false)}
        />
      ) : (
        <AppContent onSignOut={hasSession ? signOut : undefined} />
      )}
    </SafeAreaProvider>
  );
}
