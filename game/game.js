(function(){
  // Parse query parameters into an object
  function getQuery(){
    const q = Object.fromEntries(new URLSearchParams(location.search).entries());
    // convert numeric values where possible
    ['uid','chat_id','message_id','score'].forEach(k => {
      if (q[k] !== undefined && q[k] !== ''){
        const n = Number(q[k]);
        if (!Number.isNaN(n)) q[k] = n;
      }
    });
    return q;
  }

  const params = getQuery();
  console.log('Game params:', params);

  const uid = params.uid || null;
  const chat_id = params.chat_id || null;
  const message_id = params.message_id || null;
  const sig = params.sig || params.SIG || null;

  async function sendScore(score){
    if (!uid || !chat_id || !message_id || !sig){
      console.warn('Missing required params, not sending score', {uid, chat_id, message_id, sig});
      return {ok:false, error:'missing_params'};
    }

    const payload = { uid: Number(uid), chat_id: Number(chat_id), message_id: Number(message_id), score: Number(score), sig };
    console.log('Sending score payload', payload);
    try{
      const res = await fetch('/api/score', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(()=>null);
      if (!res.ok){
        console.warn('Score submission failed', res.status, data);
        return {ok:false, status: res.status, data};
      }
      console.log('Score submitted ok', data);
      return {ok:true, data};
    }catch(err){
      console.error('Error sending score', err);
      return {ok:false, error: String(err)};
    }
  }

  // Expose a global function the game can call when finished
  window.reportScore = sendScore;
  window.getGameParams = () => Object.assign({}, params);

  // Small debug overlay to manually send score while developing
  function createDebugUI(){
    const el = document.createElement('div');
    el.style.position = 'fixed';
    el.style.right = '8px';
    el.style.bottom = '8px';
    el.style.zIndex = 9999;
    el.style.fontFamily = 'system-ui, sans-serif';
    el.style.color = '#fff';

    const input = document.createElement('input');
    input.type = 'number';
    input.placeholder = 'score';
    input.style.width = '80px';
    input.style.marginRight = '6px';

    const btn = document.createElement('button');
    btn.textContent = 'Send score';
    btn.onclick = async () => {
      const s = Number(input.value) || 0;
      btn.disabled = true;
      btn.textContent = 'Sending...';
      const r = await sendScore(s);
      btn.disabled = false;
      btn.textContent = 'Send score';
      alert('Result: ' + JSON.stringify(r));
    };

    el.appendChild(input);
    el.appendChild(btn);

    // show parsed params
    const p = document.createElement('div');
    p.style.marginTop = '6px';
    p.style.fontSize = '12px';
    p.textContent = JSON.stringify(params);
    el.appendChild(p);

    document.body.appendChild(el);
  }

  // Try to integrate with Phaser: if global `game` exists and emits 'gameover' event with score
  function hookPhaser(){
    try{
      if (window.game && typeof window.game.events?.on === 'function'){
        window.game.events.on('gameover', async function(score){
          console.log('Phaser gameover hook received score', score);
          await sendScore(score);
        });
        console.log('Hooked into Phaser game events');
      }
    }catch(e){
      console.warn('Phaser hook failed', e);
    }
  }

  // Initialize debug UI and attempt hooks after DOM loaded
  if (document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded', ()=>{ createDebugUI(); hookPhaser(); });
  } else {
    createDebugUI(); hookPhaser();
  }

})();