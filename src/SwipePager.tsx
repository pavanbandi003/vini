import React, { ReactNode, useMemo, useState } from 'react';
import { Animated, PanResponder, Platform, View } from 'react-native';
import { Story } from './model';

class SwipeGestureState {
 busy=false;
 axis:'x'|'y'|null=null;
}

/** A single mounted card: a completed swipe advances exactly one story. */
export function SwipePager({items,index,onChange,onReachEnd,height,children}:{items:Story[];index:number;onChange:(i:number)=>void;onReachEnd?:()=>void;height:number;children:(story:Story)=>ReactNode}) {
 const [offsetX]=useState(()=>new Animated.Value(0));
 const [offsetY]=useState(()=>new Animated.Value(0));
 const current=Math.max(0,Math.min(index,items.length-1));
 const pan=useMemo(()=>{
  const gesture=new SwipeGestureState();
  const reset=()=>Animated.parallel([
   Animated.spring(offsetX,{toValue:0,useNativeDriver:true,speed:24,bounciness:3}),
   Animated.spring(offsetY,{toValue:0,useNativeDriver:true,speed:24,bounciness:3})
  ]).start(()=>{gesture.busy=false;});
  const shouldCaptureSwipe=(_:unknown,g:{dx:number;dy:number})=>!gesture.busy&&Math.max(Math.abs(g.dx),Math.abs(g.dy))>12;

  return PanResponder.create({
   onMoveShouldSetPanResponderCapture:shouldCaptureSwipe,
   onMoveShouldSetPanResponder:shouldCaptureSwipe,
   onPanResponderGrant:()=>{offsetX.stopAnimation();offsetY.stopAnimation();gesture.axis=null;},
   onPanResponderMove:(_,g)=>{
    if(gesture.busy)return;
    const horizontal=Math.abs(g.dx)>Math.abs(g.dy);
    gesture.axis=horizontal?'x':'y';
    if(horizontal){offsetX.setValue(Math.max(-height*.4,Math.min(height*.4,g.dx)));offsetY.setValue(0);}
    else{offsetY.setValue(Math.max(-height*.4,Math.min(height*.4,g.dy)));offsetX.setValue(0);}
   },
   onPanResponderRelease:(_,g)=>{
    if(gesture.busy)return;
    const horizontal=gesture.axis==='x'||(gesture.axis===null&&Math.abs(g.dx)>Math.abs(g.dy));
    const distance=horizontal?g.dx:g.dy;
    const direction=distance<0?1:-1;
    const next=current+direction;
    if(Math.abs(distance)<65||next<0){gesture.busy=true;reset();return;}
    if(next>=items.length){onReachEnd?.();gesture.busy=true;reset();return;}
    gesture.busy=true;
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
     ]).start(()=>{gesture.busy=false;});
    });
   },
   onPanResponderTerminationRequest:()=>false,
   onPanResponderTerminate:()=>{gesture.busy=true;reset();}
  });
 },[current,height,items.length,onChange,onReachEnd,offsetX,offsetY]);
 return <View testID="swipe-deck" style={[{flex:1,overflow:'hidden'},Platform.OS==='web'?{touchAction:'none',userSelect:'none'} as any:{}]} {...pan.panHandlers}>
  <Animated.View style={{flex:1,transform:[{translateX:offsetX},{translateY:offsetY}]}}>{items[current]&&children(items[current])}</Animated.View>
 </View>;
}
