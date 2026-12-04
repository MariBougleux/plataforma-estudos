const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  // Página "escaneada": texto desenhado num canvas e convertido em imagem (sem texto selecionável).
  await p.setContent(`<canvas id=c width=800 height=1100></canvas><script>
    const c=document.getElementById('c'),x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,800,1100);x.fillStyle='#222';x.font='28px serif';
    ['Protocolo de sinais vitais (material ficticio)','Frequencia cardiaca: 60 a 100 bpm','Temperatura axilar: 36 a 37,5 C'].forEach((t,i)=>x.fillText(t,60,120+i*60));
    document.body.innerHTML='<img src="'+c.toDataURL('image/png')+'" style="width:100%">';</script>`);
  await p.pdf({ path: require('path').join(__dirname, 'escaneado-sinais-vitais.pdf'), format: 'A4', printBackground: true });
  await b.close();
})();
