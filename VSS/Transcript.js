(() => {
  // Almacén local en memoria de la conversación
  window.teamsTranscript = [];
  const seenBlocks = new WeakMap();
  let blockCounter = 0;

  // Función que lee y actualiza los bloques de subtítulos en el DOM de Teams
  function parseCaptions() {
    // Selectores compatibles con las versiones actuales de Teams Web (v2 / nuevo Teams)
    const items = document.querySelectorAll('[data-tid="closed-caption-renderer-wrapper"], .fui-ChatMessageCompact, [class*="caption-item"]');
    
    items.forEach((item) => {
      // Asignar un ID único interno a cada bloque visual de subtítulo
      if (!seenBlocks.has(item)) {
        seenBlocks.set(item, ++blockCounter);
      }
      const id = seenBlocks.get(item);

      // Extraer el nombre del interlocutor y el texto
      const authorEl = item.querySelector('[data-tid="author"], [class*="author"], span[dir="auto"]:first-child');
      const textEl = item.querySelector('[data-tid="closed-caption-text"], [class*="caption-text"], span[dir="auto"]:last-child');

      // Respaldo por si Teams cambia los atributos internos: dividir por salto de línea
      let author = authorEl ? authorEl.innerText.trim() : '';
      let text = textEl ? textEl.innerText.trim() : '';

      if (!author || !text || author === text) {
        const lines = item.innerText.split('\n').map(l => l.trim()).filter(Boolean);
        if (lines.length >= 2) {
          author = lines[0];
          text = lines.slice(1).join(' ');
        }
      }

      if (!text) return;

      // Buscar si este bloque ya existe para actualizarlo conforme la persona termina su frase
      const existingIndex = window.teamsTranscript.findIndex(entry => entry.id === id);
      const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

      if (existingIndex !== -1) {
        window.teamsTranscript[existingIndex].text = text;
      } else {
        window.teamsTranscript.push({
          id,
          time: timestamp,
          speaker: author || 'Desconocido',
          text
        });
      }
    });
  }

  // Observador que reacciona en tiempo real sin importar si cambias de pestaña o tamaño
  const observer = new MutationObserver(() => {
    parseCaptions();
  });

  observer.observe(document.body, {
    childList: true,
    subtree: true,
    characterData: true
  });

  // Función global para descargar el archivo de texto al terminar
  window.descargarTranscripcion = () => {
    parseCaptions(); // Última lectura
    if (window.teamsTranscript.length === 0) {
      console.warn('⚠️ Aún no se han detectado subtítulos.');
      return;
    }

    const content = window.teamsTranscript
      .map(row => `[${row.time}] ${row.speaker}: ${row.text}`)
      .join('\n\n');

    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Transcripcion_Teams_${new Date().toISOString().slice(0,10)}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    console.log(`✅ Descargadas ${window.teamsTranscript.length} intervenciones.`);
  };

  console.log('🎙️ Captura local de Teams INICIADA. Puedes cambiar de pestaña sin problema.');
  console.log('💾 Cuando termine la reunión, escribe descargarTranscripcion() en esta consola y presiona Enter.');
})();
