<!doctype html><html lang="zh-CN"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,user-scalable=no,viewport-fit=cover">
<title>再救一只！ · 四种救援行动</title>
<style>
*{box-sizing:border-box;touch-action:none;user-select:none;-webkit-tap-highlight-color:transparent}
body{margin:0;overflow:hidden;background:#05111b;color:#fff6e6;font:20px "Microsoft YaHei UI","Microsoft YaHei",system-ui,sans-serif}
main{position:absolute;left:50%;top:50%;width:1280px;height:720px;overflow:hidden;background:#082231}
canvas,#ui{position:absolute;inset:0}
#ui{pointer-events:none}button{font:inherit;background:transparent;color:inherit;cursor:pointer;pointer-events:auto;outline-offset:3px;border:none;padding:0;-webkit-appearance:none;display:flex;align-items:center;justify-content:center;transition:transform .17s,filter .2s}
button:active{transform:scale(.97)}button:focus-visible{outline:3px solid white}
h1,h2,p{margin:0}h2{font-size:30px}p{color:#c9d9df;font-size:19px;line-height:1.57}
svg{width:27px;height:27px;fill:none;stroke:currentColor;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}
.head{display:flex;align-items:center;position:absolute;left:52px;right:52px;top:34px;gap:15px}
.head h1{font-size:54px;font-weight:1000;letter-spacing:1px;transform:skew(-7deg);color:#fff5dd;text-shadow:0 5px 0 #471e16a8}
.head h1 em{color:#ffc969;font-style:normal}
.head span{border-left:1px solid #ffffff52;padding-left:25px;font-weight:650;color:#ffe7ca;font-size:22px}
.tools,.row{display:flex;align-items:center;gap:13px}.tools{margin-left:auto}
.round{background:#041729b8;border:1px solid #afd9df55;border-radius:40px;padding:12px;width:54px;height:54px}
.pick{position:absolute;top:145px;width:280px;height:471px;border-radius:30px;display:block;text-align:left;box-shadow:0 24px 56px #0113224a,inset 0 0 0 1.5px #c1deed47;overflow:hidden}
.pick .idx{position:absolute;left:19px;top:19px;font:italic 800 18px system-ui;letter-spacing:1px;color:var(--c);background:#00142287;border-radius:18px;padding:4px 12px}
.pick .copy{padding:0 21px;position:absolute;top:247px;left:0;right:0}
.pick h2{font-size:29px;white-space:nowrap;letter-spacing:-.8px;margin-bottom:9px}
.pick .cta{position:absolute;bottom:18px;left:20px;right:20px;display:flex;align-items:center;justify-content:space-between;font-size:19px;font-weight:750;color:var(--c);border-top:1px solid #def4ff28;padding-top:16px}
.pick .cta svg{width:25px}
@media(hover:hover){button:hover{filter:brightness(1.15)}.pick:hover{box-shadow:inset 0 0 0 3px var(--c),0 0 21px #bcecff2a}.pick:hover .cta svg{transform:translateX(4px)}}
.footer{position:absolute;top:646px;left:55px;right:55px;display:flex;align-items:center;justify-content:space-between;font-size:18px;font-weight:600;color:#e4ecef}
kbd{font:700 16px system-ui;display:inline-block;padding:3px 9px;background:#ffffff20;border:1px solid #e9efff4d;border-bottom-width:3px;border-radius:7px;margin-right:6px;color:white}
#tip{position:absolute;bottom:86px;left:50%;transform:translateX(-50%);background:#092231e6;padding:12px 25px;border-radius:28px;font-weight:bold;pointer-events:none}#tip:empty{display:none}
#hud{position:absolute;top:21px;left:28px;right:25px;display:flex;align-items:center;gap:15px}
#hud h2{font-size:26px}
#hud small{color:#cce0e9;font-size:17px}
#hud .score{margin-left:auto;font-weight:bold;font-size:19px;white-space:nowrap;color:#cbdee8}
#hud .score b{font:800 26px system-ui;margin:0 15px 0 6px;color:#fff1cb}
#timer{position:absolute;left:50%;top:19px;transform:translateX(-50%);font:800 35px system-ui;font-variant-numeric:tabular-nums;color:#fff7e6}
#skill{position:absolute;left:1030px;top:621px;width:218px;height:76px;border-radius:45px;background:linear-gradient(135deg,#fff5cd,var(--c));color:#102331;font-weight:900;font-size:26px;gap:16px;box-shadow:0 3px 24px #ffcc6422;border:1.5px solid #fffbde7a}
#skill span{font-size:17px;border-radius:14px;padding:3px 8px;border:1px solid #16303d65}
#skill.off{background:#244559;color:#c0d9e5}
#hint{position:absolute;top:642px;text-align:center;left:225px;right:225px;font-size:22px;letter-spacing:.4px;font-weight:700;text-shadow:0 2px 8px #081520}
.soft{position:absolute;left:38px;top:646px;color:#c4dae4;font-size:17px;font-weight:650}
.veil{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;background:#061723bf;backdrop-filter:blur(7px);pointer-events:auto}
.dialog{width:680px;background:linear-gradient(142deg,#174154,#091a29);border:1px solid #6e9ea7aa;border-radius:32px;box-shadow:0 35px 100px #0006;padding:43px 45px;animation:up .24s ease-out;text-align:center}
.dialog h1{font-size:40px;margin:12px 0 20px}.dialog p{font-size:21px}.dialog strong{color:var(--c);letter-spacing:2px}
.dialog .row{margin-top:30px;justify-content:center}.dialog button{background:#0b2334;border:1px solid #c3dae344;border-radius:34px;padding:16px 27px;font-weight:bold}
button.primary{color:#082130;background:var(--c)}.stats{display:flex;justify-content:space-around;padding:20px 0;margin:25px 0;color:#cde1ec;border-block:1px solid #8fd0f040}
.stats b{display:block;color:var(--c);font:900 41px system-ui}
@keyframes up{from{transform:translateY(14px);opacity:.35}to{transform:none;opacity:1}}
</style></head><body><main id="stage"><canvas id="scene" width="1280" height="720"></canvas><section id="ui"><p style="margin:337px;text-align:center">正在准备救援行动…</p></section><div id="tip"></div></main><script>
const sources=/*ART*/;
/*GAME*/
</script></body></html>
