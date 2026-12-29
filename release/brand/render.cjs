// Optional artwork export. Original SVG sources and all rendered PNGs are included.
// Requires Inkscape and Node, only for people editing the artwork.
const {execFileSync}=require("node:child_process");
const fs=require("node:fs"), path=require("node:path");
const here=__dirname;
const svg=fs.readFileSync(path.join(here,"mark.svg"),"utf8");
const mark=svg.slice(svg.indexOf("<rect"),svg.lastIndexOf("</svg>"));
function exportPng(source,out,w,h) {
    execFileSync("inkscape",["--pipe","--export-type=png","--export-filename="+out,
        "--export-width="+w,"--export-height="+h],{input:source});
}
for (const w of [16,32,48,128]) {
    const pic = w===128 ? '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-16 -16 128 128">'+mark+'</svg>' : svg;
    exportPng(pic,path.join(here,"../../icons",w+".png"),w,w);
}
// The two formats share the mark and use different crops of a strip of 35mm film.
for(const [w,h] of [[440,280],[1400,560]]){
    const shot=(x,c1,c2)=>'<rect x="'+x+'" y="-54" width="174" height="108" rx="3" fill="'+c1+'"/>'+
        '<circle cx="'+(x+87)+'" cy="0" r="33" fill="'+c2+'"/>'+
        '<path d="M'+x+' 48q63-82 174-12v18H'+x+'z" fill="#20130e"/>';
    const frames=Array.from({length:7},(_,i)=>shot((i-3)*182-87,...[
        ["#773221","#fe925d"],["#192f30","#76a7a0"],["#a53c1c","#febf6e"],
        ["#251c16","#fcce8e"],["#264546","#dc8558"],["#a5401a","#ffd89a"],["#292623","#a3422d"]
    ][i])).join("");
    const art='<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'" viewBox="'+(-140*w/h)+' -140 '+(280*w/h)+' 280">'+
        '<defs><radialGradient id="spot" cx="0.29" cy="0.02" r="0.85"><stop stop-color="#cb4820"/><stop offset=".52" stop-color="#522315"/><stop offset="1" stop-color="#1c1411"/></radialGradient>'+
        '<pattern id="slots" patternUnits="userSpaceOnUse" width="18" height="10"><rect width="10" height="7" rx="1.3" fill="#efd19b"/></pattern>'+
        '<radialGradient id="fade"><stop offset=".48" stop-color="#110e0c" stop-opacity="0"/><stop offset="1" stop-color="#0e0a07" stop-opacity=".72"/></radialGradient></defs>'+
        '<rect x="-450" y="-150" width="900" height="300" fill="url(#spot)"/>'+
        '<g transform="rotate(-13)"><rect x="-650" y="-75" width="1300" height="150" fill="#100e0b"/>'+
        '<rect x="-650" y="-70" width="1300" height="9" fill="url(#slots)"/><rect x="-650" y="60" width="1300" height="9" fill="url(#slots)"/>'+
        frames+'</g><rect x="-430" y="-150" width="860" height="300" fill="url(#fade)"/>'+
        '<g transform="scale(1.32) translate(-48 -48)"><rect x="-5" y="-5" width="106" height="106" rx="24" fill="#120f0d"/>'+mark+'</g></svg>';
    exportPng(art,path.join(here,"promo-"+w+"x"+h+".png"),w,h);
}
