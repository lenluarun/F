import * as React from "react";
import {createRoot, Root} from "react-dom/client";
import QRCodeAssemble from "./QRCodeAssemble";
import ScrollProgressOutline from "./ScrollProgressOutline";
import ButtonMorphCard from "./ButtonMorphCard";
import GooeyDeleteConfirm from "./GooeyDeleteConfirm";

const style = {minWidth:0,minHeight:0};
const mounts = new Map<Element,Root>();
function widget(el: HTMLElement) {
    const kind=el.dataset.widget;
    if (kind==="qr") return <QRCodeAssemble style={style} theme="light" size={175} text={el.dataset.code} loop={false} showButton={false} background="#ffffff" color="#183f30"/>;
    if (kind==="outline") return <ScrollProgressOutline style={style} background="#edf3eb" activeColor="#193f30" textColor="#546356" lineColor="#b4c9b3" title="Connection steps" size={58} autoplay={false} items={["Install FolderGate","Load the extension","Open the in-chat panel","Review on desktop","Share the result"]}/>;
    if (kind==="details") return <ButtonMorphCard style={style} size={385} label="View file permissions" background="#edf3eb" autoplay={false} card={<div style={{width:300,padding:18,color:"white",font:"16px/1.5 system-ui"}}><b>Desktop approval required</b><p>List, read, create or replace text files in your selected workspace and subfolders. Each request opens a Windows approval dialog.</p></div>}/>;
    if (kind==="stop") return <GooeyDeleteConfirm style={style} theme="light" background="#ffffff" accent="#a33b32" font={{fontFamily:"system-ui",fontSize:32}} size={70} confirmText="Stop" cancelText="Keep" onDecision={(yes:boolean)=>{const b=el.closest("dialog")?.querySelector<HTMLButtonElement>(yes?'[data-act="halt"]':'[data-act="close"]');b?.click();}}/>;
}
function update() {
    for(const [el,root] of mounts)if(!el.isConnected){root.unmount();mounts.delete(el);}
    document.querySelectorAll<HTMLElement>("[data-widget]").forEach(el=>{
        if(mounts.has(el))return;
        const root=createRoot(el);mounts.set(el,root);root.render(widget(el));
    });
}
update();
new MutationObserver(records=>{
    if(records.some(r=>[...r.addedNodes,...r.removedNodes].some(node=>node instanceof Element && (node.matches('[data-widget]')||node.querySelector('[data-widget]')))))update();
}).observe(document.body,{subtree:true,childList:true});
