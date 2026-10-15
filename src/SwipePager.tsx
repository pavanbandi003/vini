import React, { ReactNode, useRef } from 'react';
import { Animated, PanResponder, Platform, View } from 'react-native';
import { Story } from './model';

/** A single mounted card: a completed swipe advances exactly one story. */
export function SwipePager({items,index,onChange,height,children}:{items:Story[];index:number;onChange:(i:number)=>void;height:number;children:(story:Story)=>ReactNode}) {
 const offsetX=useRef(new Animated.Value(0)).current;
 const offsetY=useRef(new Animated.Value(0)).current;
 const busy=useRef(false);
 const axis=useRef<'x'|'y'|null>(null);
 const current=Math.max(0,Math.min(index,items.length-1));
 const reset=()=>Animated.parallel([
  Animated.spring(offsetX,{toValue:0,useNativeDriver:true,speed:24,bounciness:3}),
  Animated.spring(offsetY,{toValue:0,useNativeDriver:true,speed:24,bounciness:3})
 ]).start(()=>{busy.current=false;});
 const shouldCaptureSwipe=(_:unknown,g:{dx:number;dy:number})=>!busy.current&&Math.max(Math.abs(g.dx),Math.abs(g.dy))>12;
 const pan=PanResponder.create({
  onMoveShouldSetPanResponderCapture:shouldCaptureSwipe,
  onMoveShouldSetPanResponder:shouldCaptureSwipe,
  onPanResponderGrant:()=>{offsetX.stopAnimation();offsetY.stopAnimation();axis.current=null;},
  onPanResponderMove:(_,g)=>{
   if(busy.current)return;
   const horizontal=Math.abs(g.dx)>Math.abs(g.dy);
   axis.current=horizontal?'x':'y';
   if(horizontal){offsetX.setValue(Math.max(-height*.4,Math.min(height*.4,g.dx)));offsetY.setValue(0);}
   else{offsetY.setValue(Math.max(-height*.4,Math.min(height*.4,g.dy)));offsetX.setValue(0);}
  },
  onPanResponderRelease:(_,g)=>{
   if(busy.current)return;
   const horizontal=axis.current==='x'||(axis.current===null&&Math.abs(g.dx)>Math.abs(g.dy));
   const distance=horizontal?g.dx:g.dy;
   const direction=distance<0?1:-1;
   const next=current+direction;
   if(Math.abs(distance)<65||next<0||next>=items.length){busy.current=true;reset();return;}
   busy.current=true;
   const outX=horizontal?-direction*height:0;
   const outY=horizontal?0:-direction*height;
   Animated.parallel([
    Animated.timing(offsetX,{toValue:outX,duration:140,useNativeDriver:true}),
    Animated.timing(offsetY,{toValue:outY,duration:140,useNativeDriver:true})
   ]).start(({finished})=>{
    if(!finished){reset();return;}
    onChange(next);
    offsetX.setValue(-outX);
    offsetY.setValue(-outY);
    Animated.parallel([
     Animated.timing(offsetX,{toValue:0,duration:180,useNativeDriver:true}),
     Animated.timing(offsetY,{toValue:0,duration:180,useNativeDriver:true})
    ]).start(()=>{busy.current=false;});
   });
  },
  onPanResponderTerminationRequest:()=>false,
  onPanResponderTerminate:()=>{busy.current=true;reset();}
 });
 return <View testID="swipe-deck" style={[{flex:1,overflow:'hidden'},Platform.OS==='web'?{touchAction:'none',userSelect:'none'} as any:{}]} {...pan.panHandlers}>
  <Animated.View style={{flex:1,transform:[{translateX:offsetX},{translateY:offsetY}]}}>{items[current]&&children(items[current])}</Animated.View>
 </View>;
}
