    // ================= Contexte : DANS l'iframe du lecteur =================
    if (!isTopFrame) {
        // Seulement dans NOTRE iframe (nommee dans buildOverlay) : anime-sama
        // charge desormais lui-meme ansembed dans #playerDF, et le clic
        // automatique y lancait une 2e lecture en arriere-plan (v6.13).
        // v7.18.0 : iframe cachee qui TELECHARGE l'episode suivant (turbo) pendant qu'on regarde le courant (voir 30-lecteur.js)
        if (window.name === PRELOAD_FRAME_NAME && location.hostname.indexOf('odysee.com') !== -1) { runPreloadFrame(); return; }
        if (window.name !== PLAYER_FRAME_NAME) { if (location.hostname.indexOf('odysee.com') !== -1) window.parent.postMessage({ type: MSG_PREFIX + 'vstate', s: 'iframe odysee SANS le bon nom (nom=' + window.name + ')' }, '*'); return; }
        if (location.hostname.indexOf('odysee.com') !== -1) { runInsidePlayerFrame_odysee(); return; }
        if (location.hostname.indexOf('sibnet.ru') !== -1) { runInsidePlayerFrame_sibnet(); return; }
        if (location.hostname.indexOf('ansembed.net') !== -1) { runInsidePlayerFrame_ansembed(); return; }
        if (/(^|\.)youtube(-nocookie)?\.com$/.test(location.hostname)) { runInsidePlayerFrame_youtube(); return; }
        // Autre hebergeur (ex. lecteur 2 d'animoflix) : pilote generique,
        // possible depuis @match *://*/* (v6.21). Marche si la <video> est
        // dans cette page ; sinon le calque passe au lecteur suivant.
        runInsidePlayerFrameGeneric({
            label: location.hostname,
            playSelectors: ['.jw-icon-display', '.vjs-big-play-button', '.plyr__control--overlaid', 'button[aria-label="Play"]', 'button[aria-label="Lecture"]']
        });
        return;
    }

    // ================= Generique : lecteur video (DANS l'iframe) =================
    //
    // Partage par Odysee et Sibnet - seules les differences reelles entre
    // les deux (selecteurs du bouton lecture, presence ou non d'un menu de
    // qualite) sont passees en parametre (cfg).
    function runInsidePlayerFrameGeneric(cfg) {
        console.log('[AnimeTracker v6] (' + cfg.label + ') script demarre');

        // v7.24 : erreurs de l'hebergeur lues dans la page du lecteur (Odysee : « resolve response » / « preparer votre compte » / fichier non charge ;
        // YouTube : video indisponible) -> un seul message par type vers la page, qui affiche une aide.
        (function hostErrorWatch() {
            const sent = {}; let n = 0;
            const post = (k) => { if (sent[k]) return; sent[k] = true; window.parent.postMessage({ type: MSG_PREFIX + 'host-error', kind: k, host: location.hostname }, '*'); };
            const iv = setInterval(() => {
                if (++n > 80) { clearInterval(iv); return; }
                if (/odysee\.com$/.test(location.hostname)) {
                    const t = document.body ? document.body.textContent : '';
                    if (/resolve response|pr[eé]parer votre compte|preparing your account/i.test(t)) post('init');
                    else if (/[eé]chec du chargement du fichier|failed to load (the )?file/i.test(t)) post('file');
                } else if (/youtube/.test(location.hostname)) {
                    const e = document.querySelector('.ytp-error');
                    if (e && e.offsetParent !== null) post('yt');
                }
            }, 3000);
        })();

        let config = null;
        let outroSignalSent = false;
        let playbackStarted = false; // evenement 'play' reel, PAS juste "la balise <video> existe" (faux sur sibnet, ou elle existe des le depart)

        // v7.24.1 : etat reel envoye a la page toutes les 3 s (affiche dans « Copier le diagnostic »), meme sans <video>
        (function vstateWatch() {
            let vn = 0;
            const vIv = setInterval(() => {
                if (++vn > 100) { clearInterval(vIv); return; }
                const v = document.querySelector('video'), src = (v && v.currentSrc) || '';
                window.parent.postMessage({ type: MSG_PREFIX + 'vstate', s: 'iframe ' + location.hostname + ' nom=' + window.name + ' video=' + (v ? 'oui' : 'NON') + (v ? ' paused=' + v.paused + ' t=' + v.currentTime.toFixed(1) + ' rs=' + v.readyState + ' src=' + (src.slice(0, 5) === 'blob:' ? 'blob' : /\.mp4/.test(src) ? 'mp4' : /m3u8/.test(src) ? 'hls' : src ? 'autre' : 'vide') + ' err=' + (v.error ? v.error.code : 0) : '') + ' started=' + playbackStarted + ' turbo=' + turboBusy }, '*');
            }, 3000);
        })();

        function findVideo() { return document.querySelector('video'); }

        // Souris dans le lecteur : la page affiche ses boutons Prec./Suiv. (v6.38).
        let lastActivityPost = 0;
        const postActivity = () => {
            const now = Date.now();
            if (now - lastActivityPost < 400) return;
            lastActivityPost = now;
            window.parent.postMessage({ type: MSG_PREFIX + 'activity' }, '*');
        };
        document.addEventListener('mousemove', postActivity, true);
        document.addEventListener('touchstart', postActivity, true);

        function waitForVideo(callback) {
            const existing = findVideo();
            if (existing) { callback(existing); return; }
            const observer = new MutationObserver(() => {
                const v = findVideo();
                if (v) { observer.disconnect(); callback(v); }
            });
            observer.observe(document.documentElement, { childList: true, subtree: true });
        }

        // cfg.autoClickIntervalMs/MaxAttempts sont parametrables par
        // hebergeur (voir appelants) : sibnet passe par un plugin de pub
        // VAST avant la vraie video (adCancelTimeout 10s, responseTimeout
        // 20s dans sa propre config, vus dans son HTML) - si la requete de
        // pub est bloquee par un bloqueur de pub, le plugin peut rester
        // "en attente" un moment avant de laisser passer le contenu.
        // Recliquer toutes les 500ms (valeur d'origine, pensee pour
        // Odysee qui n'a pas cette etape) risquait d'interrompre/relancer
        // cette sequence pub-puis-video au lieu de la laisser aboutir -
        // constate en usage reel le 2026-09-21 (lecteur sibnet reste
        // bloque indefiniment sur "Video indisponible ? Changez de
        // lecteur" avec un blocage de pub actif). Sibnet reclique donc
        // moins souvent et attend plus longtemps avant d'abandonner.
        let autoClickAttempts = 0;
        const intervalMs = cfg.autoClickIntervalMs || 500;
        const maxAttempts = cfg.autoClickMaxAttempts || 20;
        const autoClickInterval = setInterval(() => {
            if (playbackStarted || autoClickAttempts > maxAttempts) { clearInterval(autoClickInterval); return; }
            autoClickAttempts++;
            for (let i = 0; i < cfg.playSelectors.length; i++) {
                const btn = document.querySelector(cfg.playSelectors[i]);
                if (btn) {
                    btn.click();
                    console.log('[AnimeTracker v6] (' + cfg.label + ') clic automatique sur le bouton lecture (' + cfg.playSelectors[i] + '), tentative ' + autoClickAttempts + '/' + maxAttempts);
                    return;
                }
            }
        }, intervalMs);

        const reloadWatchdogMs = cfg.reloadWatchdogMs || 10000;
        setTimeout(() => {
            if (playbackStarted || turboBusy) return;
            const reloadKey = 'anime-tracker-reload-' + location.href;
            if (sessionStorage.getItem(reloadKey)) {
                console.log('[AnimeTracker v6] (' + cfg.label + ') video toujours non demarree apres rechargement, abandon');
                window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'echec' }, '*');
                return;
            }
            sessionStorage.setItem(reloadKey, '1');
            console.log('[AnimeTracker v6] (' + cfg.label + ') video non demarree apres ' + Math.round(reloadWatchdogMs / 1000) + 's, rechargement automatique');
            location.reload();
        }, reloadWatchdogMs);

        // Reprise en cours d'episode (v6.13) : une seule fois par chargement
        // du lecteur - la config est renvoyee a chaque reaffichage du calque
        // et ne doit pas faire reculer la lecture.
        let resumeApplied = false;
        function applyResumeIfNeeded(video) {
            if (resumeApplied || !config || !config.resumeAt) return;
            resumeApplied = true;
            if (video.currentTime >= config.resumeAt) return;
            video.currentTime = config.resumeAt;
            console.log('[AnimeTracker v6] (' + cfg.label + ') reprise a ' + Math.round(config.resumeAt) + 's');
        }

        let introSkipTimer = null;
        function applyIntroSkipIfNeeded(video) {
            applyResumeIfNeeded(video);
            // introStart > 0 (resume avant le generique) : gere au fil de la
            // lecture par le timeupdate plus bas, pas au demarrage.
            if (!config || !config.introEnd || config.introStart) return;
            if (introSkipTimer || video.currentTime >= config.introEnd) return;
            // v7.15.4 : UN seul saut, et seulement quand la lecture est stable (constat 2026-11-05 : un saut des
            // le chargement, sur un fichier encore froid chez le CDN, bloque le lecteur). Stable = en lecture,
            // 8 s d'avance en tampon, depuis 4 s. Abandon de l'attente apres 90 s : on saute quand meme.
            const t0 = Date.now(); let okSince = 0;
            console.log('[AnimeTracker v6] (' + cfg.label + ') saut d\'intro en attente d\'une lecture stable');
            introSkipTimer = setInterval(() => {
                if (!config || !config.introEnd || video.currentTime >= config.introEnd) { clearInterval(introSkipTimer); return; }
                if (turboBusy) return; // v7.18.1 : telechargement turbo en cours (video en pause voulue) : on attend la lecture depuis la memoire
                // v7.18.1 : fichier en memoire (blob:) = sauts instantanes, aucune raison d'attendre : saut des que la video est prete
                const mem = /^blob:/.test(video.currentSrc || '') && video.readyState >= 3;
                const b = video.buffered, ahead = b.length ? b.end(b.length - 1) - video.currentTime : 0;
                okSince = (!video.paused && video.readyState >= 3 && ahead >= 8) ? (okSince || Date.now()) : 0;
                if (!mem && !(okSince && Date.now() - okSince >= 4000) && Date.now() - t0 < 90000) return;
                clearInterval(introSkipTimer);
                video.currentTime = config.introEnd;
                const p = video.play();
                if (p && p.catch) p.catch(() => {});
                console.log('[AnimeTracker v6] (' + cfg.label + ') intro sautee, demarrage a ' + config.introEnd + 's');
            }, 500);
        }

        let autoUnmuteAttempted = false;
        function tryAutoUnmute(video, force, userGesture) {
            if (autoUnmuteAttempted && !force) return;
            autoUnmuteAttempted = true;
            // v7.22.1 : un vrai clic est un geste utilisateur, Chrome n'en refuse pas le son : rien a rattraper. Avant, la garde
            // ci-dessous relancait la lecture (et remettait muet) si la video se mettait en pause dans les 350 ms, donc le clic
            // fait pour METTRE EN PAUSE etait annule (« la pause se retire toute seule », 5-6 clics de suite : bascule muet/son).
            if (userGesture) { try { video.muted = false; } catch (e) {} return; }
            let recovered = false;
            function recoverIfPaused() {
                if (recovered || !video.paused) return;
                recovered = true;
                try { video.muted = true; } catch (e) {}
                const p = video.play();
                if (p && p.catch) p.catch(() => {});
            }
            video.addEventListener('pause', recoverIfPaused);
            try { video.muted = false; } catch (e) {}
            // Fenetre de surveillance courte (pas 1.5s) : Chrome met la
            // video en pause QUASI INSTANTANEMENT quand il refuse le son
            // suite a `muted = false` sans geste utilisateur reel - une
            // fenetre longue finissait par avaler une vraie pause
            // volontaire de l'utilisateur a la place (constate sur sibnet
            // 2026-09-21 : "la video ne garde pas la pause", plus visible
            // ici que sur Odysee car le son met plus de temps a passer sur
            // sibnet, donc cette fonction est rappelee plus souvent, a
            // chaque vrai clic tant que la video reste muette).
            setTimeout(() => {
                recoverIfPaused();
                video.removeEventListener('pause', recoverIfPaused);
            }, 350);
        }

        let lastRealUnmuteAttempt = 0;
        document.addEventListener('click', (e) => {
            if (!e.isTrusted) return;
            const video = findVideo();
            if (!video || !video.muted) return;
            const now = Date.now();
            if (now - lastRealUnmuteAttempt < 1000) return;
            lastRealUnmuteAttempt = now;
            tryAutoUnmute(video, true, true);
        }, true);

        // Raccourcis (v7.11) : le focus est souvent DANS le lecteur, ou la page ne voit pas le clavier -> on relaie N / P / S / Echap au calque.
        document.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.altKey || e.metaKey || e.shiftKey) return;
            const t = e.target;
            if (t && (/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) || t.isContentEditable)) return;
            const k = String(e.key).toLowerCase();
            if (k === 'n' || k === 'p' || k === 's' || k === 'escape') window.parent.postMessage({ type: MSG_PREFIX + 'key', key: k }, '*');
        }, true);

        // v7.17.0 : telechargement "turbo" d'un MP4 direct Odysee (voir turboFetch en bas de fichier). Le fichier est
        // tire en morceaux Range paralleles, assemble en Blob puis donne a la balise video (la pile media de Chrome,
        // qui gelait, n'est plus en cause). v7.18.0 : si l'episode a deja ete telecharge par l'iframe de prechargement
        // (turboAsk), on reprend son Blob. Echec (CORS, taille, delai) -> lecture normale.
        let turboBusy = false, turboDoneAt = 0;
        function turboLoad(video) {
            if (!TURBO_ENABLED || !/odysee\.com$/.test(location.hostname)) return;
            let tries = 0;
            const iv = setInterval(() => {
                const src = video.currentSrc || '';
                if (++tries > 120) { clearInterval(iv); window.parent.postMessage({ type: MSG_PREFIX + 'turbo-done' }, '*'); return; } // v7.18.4 : pas un MP4 direct : on laisse quand meme demarrer le prechargement du suivant
                if (!/^https:\/\/[^/]*odycdn\.com\/.+\.mp4/.test(src)) return;
                clearInterval(iv);
                turboRun(video, src);
            }, 500);
        }
        async function turboRun(video, src) {
            const L = (m) => console.log('[AnimeTracker v6] (turbo) ' + m);
            turboBusy = true;
            const wasPlaying = !video.paused;
            const giveUp = (why) => { turboBusy = false; L('abandon : ' + why + ' -> lecture normale'); video.play().catch(() => {}); window.parent.postMessage({ type: MSG_PREFIX + 'host-error', kind: 'turbo', why: String(why).slice(0, 120), host: location.hostname }, '*'); window.parent.postMessage({ type: MSG_PREFIX + 'turbo-done' }, '*'); }; // v7.24.1 : on relance TOUJOURS la lecture (avant : seulement si elle tournait deja -> video restee en pause, minuteur de demarrage, faux « indisponible ») ; v7.18.4 : le suivant se precharge meme apres un echec
            try {
                video.pause();
                let url = await turboAsk(turboKey(src), L);
                if (url) {
                    L('episode deja telecharge par le prechargement -> lecture depuis la memoire');
                    // v7.18.3 : l'URL blob: appartient a l'iframe de prechargement, retiree 90 s apres le debut de l'episode : elle serait alors
                    // revoquee et les sauts vers une zone non lue ne pourraient plus relire le fichier. On en refait une URL a NOUS
                    // (meme donnees, pas de copie en memoire : fetch(blob:).blob() partage le contenu).
                    try { url = URL.createObjectURL(await (await fetch(url)).blob()); } catch (e) { L('copie de l\'URL du prechargement impossible (' + e + ') : URL d\'origine gardee'); }
                } else {
                    L('aucun episode pret chez le prechargement (pas de reponse, ou jamais demarre) -> telechargement normal');
                    const blob = await turboFetch(src, L, (pct) => window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'buffering', pct: pct }, '*'));
                    url = URL.createObjectURL(blob);
                }
                // position et etat A CET INSTANT (le lecteur Odysee peut avoir relance la lecture normale pendant le telechargement)
                const nowT = video.currentTime, play = wasPlaying || !video.paused;
                video.addEventListener('loadedmetadata', () => {
                    try { if (nowT > 1) video.currentTime = nowT; } catch (e) {}
                    turboBusy = false; turboDoneAt = Date.now();
                    if (play) video.play().catch(() => {});
                    window.parent.postMessage({ type: MSG_PREFIX + 'turbo-done' }, '*');
                }, { once: true });
                video.addEventListener('error', () => { // Blob inutilisable (prechargement ferme trop tot ?) -> flux d'origine
                    L('lecture depuis la memoire impossible -> flux d\'origine');
                    const t = video.currentTime;
                    video.addEventListener('loadedmetadata', () => { try { video.currentTime = t; } catch (e) {} video.play().catch(() => {}); }, { once: true });
                    video.src = src; video.load(); turboBusy = false; window.parent.postMessage({ type: MSG_PREFIX + 'turbo-done' }, '*');
                }, { once: true });
                video.src = url;
            } catch (e) { giveUp(String(e)); }
        }

        // v7.25.1 : journal des actions sur la balise video (diagnostic E466 : lecture bloquee a rs=1 dans Chrome seulement).
        // Chaque currentTime=, play(), pause(), muted= est note avec son auteur (script ou Odysee) + les evenements de lecture ;
        // envoye a la page (message 'journal') qui le garde (Plus > Diagnostic, et attribut data-vc-journal sur <html>). 150 lignes max.
        function journalVideo(video) {
            let n = 0;
            const t0 = performance.now();
            const who = () => { try { const s = (new Error().stack || '').split('\n').slice(3, 5).join(' ').replace(/chrome-extension:\/\/[^\s)]*\/userscript\.html:/g, 'script:').replace(/https?:\/\/[^\s)]*\/([^\s/)]*\.js):/g, '$1:'); return (/script:|userscript/.test(s) ? 'SCRIPT ' : 'odysee ') + s.replace(/\s+/g, ' ').slice(0, 90); } catch (e) { return '?'; } };
            const post = (m) => {
                if (++n > 150) return;
                const line = ((performance.now() - t0) / 1000).toFixed(1) + 's t=' + video.currentTime.toFixed(1) + ' rs=' + video.readyState + ' ' + m;
                console.log('[AnimeTracker v6] (journal) ' + line);
                try { window.parent.postMessage({ type: MSG_PREFIX + 'journal', m: line }, '*'); } catch (e) {}
            };
            try {
                // prototype du monde « page » (unsafeWindow) : sinon les appels d'Odysee ne passent pas par nos crochets. Une seule balise video dans ce cadre.
                const W = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window, P = W.HTMLMediaElement.prototype;
                const d = Object.getOwnPropertyDescriptor(P, 'currentTime'), dm = Object.getOwnPropertyDescriptor(P, 'muted');
                if (d && d.set) Object.defineProperty(P, 'currentTime', { configurable: true, get() { return d.get.call(this); }, set(v) { post('currentTime=' + (+v).toFixed(1) + ' par ' + who()); d.set.call(this, v); } });
                if (dm && dm.set) Object.defineProperty(P, 'muted', { configurable: true, get() { return dm.get.call(this); }, set(v) { post('muted=' + v + ' par ' + who()); dm.set.call(this, v); } });
                ['play', 'pause', 'load'].forEach((k) => { const o = P[k]; P[k] = function () { post(k + '() par ' + who()); return o.apply(this, arguments); }; });
            } catch (e) { post('instrumentation impossible : ' + e); }
            ['loadstart', 'loadedmetadata', 'canplay', 'playing', 'waiting', 'stalled', 'seeking', 'seeked', 'emptied', 'error', 'ended', 'pause', 'play'].forEach((ev) => video.addEventListener(ev, () => post('evenement ' + ev + (ev === 'error' && video.error ? ' code ' + video.error.code : '') + ' src=' + (/^blob:/.test(video.currentSrc || '') ? 'blob' : (video.currentSrc ? 'direct' : 'vide'))), true));
            post('journal demarre, paused=' + video.paused + ' muted=' + video.muted);
        }

        waitForVideo((video) => {
            console.log('[AnimeTracker v6] (' + cfg.label + ') element video trouve');
            journalVideo(video);
            turboLoad(video);
            video.addEventListener('play', () => { playbackStarted = true; }, { once: true });
            // v7.13 : état de lecture réel vers le panneau (il se masque quelques secondes après le début de la lecture)
            const postPlay = (on) => window.parent.postMessage({ type: MSG_PREFIX + 'playstate', playing: on }, '*');
            video.addEventListener('playing', () => postPlay(true));
            video.addEventListener('pause', () => postPlay(false));
            video.addEventListener('ended', () => postPlay(false));
            if (!video.paused && !video.ended && video.readyState > 2) postPlay(true);

            window.parent.postMessage({ type: MSG_PREFIX + 'ready' }, '*');
            window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'video-trouvee' }, '*');

            if (config) applyIntroSkipIfNeeded(video);
            tryAutoUnmute(video);

            function reportMuteState() {
                window.parent.postMessage({ type: MSG_PREFIX + 'mute-state', muted: video.muted }, '*');
            }
            reportMuteState();
            video.addEventListener('volumechange', reportMuteState);

            video.addEventListener('progress', () => {
                if (video.duration && isFinite(video.duration) && video.buffered.length > 0) {
                    const bufferedEnd = video.buffered.end(video.buffered.length - 1);
                    const pct = Math.min(100, Math.round((bufferedEnd / video.duration) * 100));
                    window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'buffering', pct: pct }, '*');
                }
            });
            video.addEventListener('canplay', () => {
                window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'pret' }, '*');
            }, { once: true });

            let lastPositionPost = 0;
            // v7.16.2 : un saut (clic sur la barre) enregistre sa cible tout de suite ; sans ca, si la lecture se fige juste apres,
            // un F5 / rechargement auto reprend a l'ancienne position (constat 2026-11-05 : reprise a 1:10 apres un saut a ~3:00)
            video.addEventListener('seeking', () => {
                if (video.currentTime > 1) window.parent.postMessage({ type: MSG_PREFIX + 'position', t: video.currentTime, d: video.duration }, '*');
            });
            // v7.18.2 : journal de fluidite (console, filtre « fluidite ») : duree de chaque saut, images perdues, attentes de donnees.
            // Sert a savoir si une gene vient du saut lui-meme, du prechargement de l'episode suivant (< 150 s apres le turbo) ou de la source.
            const FL = (m) => console.log('[AnimeTracker v6] (fluidite) ' + m);
            const dropped = () => { try { return video.getVideoPlaybackQuality().droppedVideoFrames; } catch (e) { return 0; } };
            let seekT0 = 0, waitT0 = 0;
            const ctx = () => (/^blob:/.test(video.currentSrc || '') ? 'memoire' : 'direct') + ', ' + (turboDoneAt ? Math.round((Date.now() - turboDoneAt) / 1000) + ' s apres le turbo' : 'sans turbo');
            video.addEventListener('seeking', () => { seekT0 = performance.now(); });
            video.addEventListener('seeked', () => {
                const ms = Math.round(performance.now() - seekT0), d0 = dropped(), t = video.currentTime.toFixed(0);
                FL('saut a ' + t + ' s : ' + ms + ' ms (' + ctx() + ')');
                setTimeout(() => FL('saut a ' + t + ' s, 5 s plus tard : images perdues +' + (dropped() - d0) + ', readyState ' + video.readyState), 5000);
            });
            video.addEventListener('waiting', () => { waitT0 = performance.now(); });
            video.addEventListener('playing', () => { if (waitT0) { const ms = Math.round(performance.now() - waitT0); waitT0 = 0; if (ms > 150) FL('attente de donnees ' + ms + ' ms a ' + video.currentTime.toFixed(0) + ' s (' + ctx() + ')'); } });
            // v7.22 : mesures de qualite (resolution reelle, images perdues, tampon, pauses) envoyees au recepteur local
            // _outils/surveille-extensions/qualite.py (127.0.0.1:8788). Muet si ce serveur n'est pas lance (sonde toutes les 30 s).
            (function qualiteLog() {
                let on = false, lastProbe = 0;
                const snap = () => {
                    const q = (video.getVideoPlaybackQuality && video.getVideoPlaybackQuality()) || {}, b = video.buffered, u = video.currentSrc || '';
                    return { ep: location.pathname, t: +video.currentTime.toFixed(1), w: video.videoWidth, h: video.videoHeight, drop: q.droppedVideoFrames, tot: q.totalVideoFrames,
                        ahead: b.length ? +(b.end(b.length - 1) - video.currentTime).toFixed(1) : 0, paused: video.paused, rs: video.readyState,
                        src: /^blob:/.test(u) ? 'memoire' : /\.m3u8/.test(u) ? 'hls' : /\.mp4/.test(u) ? 'mp4' : '?' };
                };
                const send = (ev) => { try { GM_xmlhttpRequest({ method: 'POST', url: 'http://127.0.0.1:8788/q', headers: { 'X-VC-Client': '1' }, data: JSON.stringify(Object.assign({ ev: ev }, snap())), timeout: 3000, onerror: () => { on = false; }, ontimeout: () => { on = false; } }); } catch (e) { on = false; } };
                ['pause', 'play', 'waiting', 'seeking', 'ended'].forEach((ev) => video.addEventListener(ev, () => { if (on) send(ev); }));
                setInterval(() => {
                    if (on) send('tick');
                    else if (Date.now() - lastProbe > 30000) { lastProbe = Date.now(); try { GM_xmlhttpRequest({ method: 'GET', url: 'http://127.0.0.1:8788/ping', headers: { 'X-VC-Client': '1' }, timeout: 2000, onload: (r) => { on = r.status === 200; }, onerror: () => {}, ontimeout: () => {} }); } catch (e) {} }
                }, 5000);
            })();
            video.addEventListener('timeupdate', () => {
                const now = Date.now();
                if (now - lastPositionPost > 5000) {
                    lastPositionPost = now;
                    window.parent.postMessage({ type: MSG_PREFIX + 'position', t: video.currentTime, d: video.duration }, '*');
                }
            });
            // Plages intro/outro (v6.15) : chacune sautee une seule fois par
            // episode, pour pouvoir revenir en arriere volontairement.
            let introRangeSkipped = false, outroRangeSkipped = false;
            video.addEventListener('timeupdate', () => {
                if (!config) return;
                const t = video.currentTime;
                if (!introRangeSkipped && config.introStart && config.introEnd > config.introStart &&
                    t >= config.introStart && t < config.introEnd) {
                    introRangeSkipped = true;
                    video.currentTime = config.introEnd;
                    console.log('[AnimeTracker v6] (' + cfg.label + ') intro sautee ' + config.introStart + 's -> ' + config.introEnd + 's');
                }
                // Fin d'outro renseignee : l'episode continue apres le
                // generique (ex. Bleach) - on saute le generique et on laisse
                // 'ended' declencher l'episode suivant.
                if (!outroRangeSkipped && config.outroStart && config.outroEnd > config.outroStart &&
                    t >= config.outroStart && t < config.outroEnd) {
                    outroRangeSkipped = true;
                    video.currentTime = config.outroEnd;
                    console.log('[AnimeTracker v6] (' + cfg.label + ') outro sautee ' + config.outroStart + 's -> ' + config.outroEnd + 's');
                }
            });
            // v6.31 : decompte affiche AVANT la coupure. Outro reglee (debut seul) :
            // signal 4 s avant, enchainement 2 s apres son debut (remaining = 6 s).
            // Sinon (pas d'outro, ou outro sautee en plage) : 4 dernieres secondes.
            video.addEventListener('timeupdate', () => {
                if (!config || outroSignalSent) return;
                const t = video.currentTime;
                if (config.outroStart && !(config.outroEnd > config.outroStart)) {
                    if (t >= config.outroStart - 4) {
                        outroSignalSent = true;
                        window.parent.postMessage({ type: MSG_PREFIX + 'outro-reached', remaining: config.outroStart + 2 - t }, '*');
                    }
                } else if (isFinite(video.duration) && video.duration > 30 && t >= video.duration - 4) {
                    outroSignalSent = true;
                    window.parent.postMessage({ type: MSG_PREFIX + 'near-end', remaining: video.duration - t }, '*');
                }
            });
            // Lecture qui cale (v6.26) : position figee ET donnees insuffisantes
            // pendant 15 s alors que la lecture avait demarre (une vraie pause
            // de l'utilisateur garde readyState >= 3). Cas reel : fichiers MP4
            // bruts mal prepares sur certaines chaines Odysee (index en fin de
            // fichier, ~8 Mbit/s) - le navigateur n'arrive pas a les lire.
            let stallLastT = -1, stallFor = 0, stallSent = false;
            // v7.15.2 : reprise rapide. Constat reel (2026-11-05) : la requete du fichier Odysee reste suspendue
            // (0 Mb/s pendant ~3 min, reseau sain) et une NOUVELLE requete (F5) relance tout de suite. On la
            // force sans recharger la page : a 5 s on se replace sur la position courante (nouveau seek = nouvelle
            // requete Range), a 10 s on recharge la source en gardant le temps (fichier direct seulement : un flux
            // blob: est gere par le lecteur Odysee, on n'y touche pas). Au-dela de 15 s, le circuit d'avant reprend.
            const stallRetry = (n) => {
                const t = video.currentTime;
                console.log('[AnimeTracker v6] (' + cfg.label + ') reprise rapide ' + n + ' a ' + Math.round(t) + 's');
                try {
                    if (n === 1) { video.currentTime = t; return; }
                    const src = video.currentSrc;
                    if (!src || /^blob:/.test(src)) return;
                    const play = !video.paused;
                    video.addEventListener('loadedmetadata', () => { try { video.currentTime = t; if (play) video.play().catch(() => {}); } catch (e) {} }, { once: true });
                    video.src = src; video.load();
                } catch (e) { console.log('[AnimeTracker v6] reprise rapide impossible : ' + e); }
            };
            setInterval(() => {
                if (!playbackStarted || video.ended) return;
                if (turboBusy) { stallFor = 0; stallLastT = -1; return; }
                const frozen = Math.abs(video.currentTime - stallLastT) < 0.2 && video.readyState < 3;
                stallLastT = video.currentTime;
                if (!frozen) {
                    if (stallSent) window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'stall-fini' }, '*');
                    stallSent = false; stallFor = 0; return;
                }
                if (stallFor === 3) { // v7.16.4 : etat reel de la balise video pendant un gel (diagnostic)
                    try {
                        const b = video.buffered, rg = [];
                        for (let i = 0; i < b.length; i++) rg.push(b.start(i).toFixed(0) + '-' + b.end(i).toFixed(0));
                        console.log('[AnimeTracker v6] (' + cfg.label + ') ETAT GEL : t=' + video.currentTime.toFixed(1) + ' readyState=' + video.readyState + ' networkState=' + video.networkState + ' paused=' + video.paused + ' seeking=' + video.seeking + ' preload=' + video.preload + ' buffered=[' + rg.join(' ') + '] erreur=' + (video.error ? video.error.code : 'aucune'));
                    } catch (e) {}
                }
                if (stallFor === 4) stallRetry(1);
                else if (stallFor === 9) stallRetry(2);
                if (++stallFor >= 15 && !stallSent) {
                    stallSent = true;
                    console.log('[AnimeTracker v6] (' + cfg.label + ') lecture bloquee depuis 15 s a ' + Math.round(video.currentTime) + 's');
                    window.parent.postMessage({ type: MSG_PREFIX + 'load-status', stage: 'stall', direct: !/^blob:/.test(video.currentSrc || '') }, '*');
                }
            }, 1000);

            video.addEventListener('ended', () => {
                if (outroSignalSent) return;
                outroSignalSent = true;
                window.parent.postMessage({ type: MSG_PREFIX + 'ended' }, '*');
            });
        });

        window.addEventListener('message', (event) => {
            if (event.source !== window.parent) return; // v7.0 : seulement le calque (pas une pub voisine)
            if (!event.data || typeof event.data.type !== 'string' || event.data.type.indexOf(MSG_PREFIX) !== 0) return;
            const type = event.data.type.slice(MSG_PREFIX.length);

            if (type === 'config') {
                config = event.data;
                outroSignalSent = false;
                const video = findVideo();
                if (video) applyIntroSkipIfNeeded(video);
                if (video) tryAutoUnmute(video);
            }
            if (type === 'unmute') {
                const video = findVideo();
                if (video) tryAutoUnmute(video, true);
            }
            if (type === 'pause') {
                const video = findVideo();
                if (video) video.pause();
            }
            if (type === 'skip') {
                const video = findVideo();
                if (video) {
                    const t = video.currentTime;
                    const to = config && config.introEnd && t < config.introEnd ? config.introEnd : t + 85;
                    video.currentTime = isFinite(video.duration) ? Math.min(to, video.duration - 1) : to;
                }
            }
            if (type === 'play') {
                const video = findVideo();
                if (video) {
                    const p = video.play();
                    if (p && p.catch) p.catch(() => {});
                }
            }
        });
    }

    // v7.25.0 : plancher de qualite HLS. Odysee joue ses flux avec hls.js (instance non accessible) : on filtre donc la liste des
    // qualites (playlist maitresse .m3u8) AVANT que le lecteur la lise. Les variantes < minH sont retirees ; s'il n'en reste aucune
    // >= minH, la playlist est laissee intacte. Sans effet sur un MP4 direct (une seule qualite).
    function hlsKeepHd(txt, minH) {
        if (typeof txt !== 'string' || txt.indexOf('#EXT-X-STREAM-INF') < 0) return txt;
        const heightOf = (l) => { const m = /RESOLUTION=\d+x(\d+)/i.exec(l); return m ? +m[1] : Infinity; }; // pas de resolution declaree -> gardee
        const lines = txt.split(/\r?\n/);
        if (!lines.some((l) => /^#EXT-X-STREAM-INF/.test(l) && heightOf(l) >= minH)) return txt;
        const out = []; let skip = false;
        for (const l of lines) {
            if (/^#EXT-X-STREAM-INF/.test(l)) { skip = heightOf(l) < minH; if (skip) continue; }
            else if (/^#EXT-X-I-FRAME-STREAM-INF/.test(l)) { if (heightOf(l) < minH) continue; }
            else if (skip && l.trim() && l[0] !== '#') { skip = false; continue; } // URI de la variante retiree
            out.push(l);
        }
        return out.join('\n');
    }
    function installHlsFloor(minH) {
        const W = (typeof unsafeWindow !== 'undefined' && unsafeWindow) || window;
        const L = (m) => console.log('[AnimeTracker v6] (qualite) ' + m);
        try {
            const f0 = W.fetch;
            if (typeof f0 === 'function') W.fetch = function () {
                return f0.apply(this, arguments).then((r) => {
                    try {
                        if (!/m3u8/i.test(r.url || '') && !/mpegurl/i.test(r.headers.get('content-type') || '')) return r;
                        return r.clone().text().then((t) => { const n = hlsKeepHd(t, minH); if (n === t) return r; L('fetch : qualites < ' + minH + 'p retirees'); return new Response(n, { status: r.status, statusText: r.statusText, headers: r.headers }); }).catch(() => r);
                    } catch (e) { return r; }
                });
            };
            const X = W.XMLHttpRequest && W.XMLHttpRequest.prototype, o0 = X && X.open;
            if (o0) X.open = function (m, url) {
                try {
                    if (/m3u8/i.test(String(url))) this.addEventListener('readystatechange', () => {
                        if (this.readyState !== 4 || this.__vcFloor || (this.responseType && this.responseType !== 'text')) return;
                        this.__vcFloor = true;
                        const t = this.responseText, n = hlsKeepHd(t, minH);
                        if (n !== t) { L('xhr : qualites < ' + minH + 'p retirees'); Object.defineProperty(this, 'responseText', { get: () => n }); Object.defineProperty(this, 'response', { get: () => n }); }
                    });
                } catch (e) { /* playlist laissee telle quelle */ }
                return o0.apply(this, arguments);
            };
        } catch (e) { L('plancher non installe : ' + e); }
    }

    function runInsidePlayerFrame_odysee() {
        installHlsFloor(720); // v7.25.0
        runInsidePlayerFrameGeneric({
            label: 'Odysee',
            // v7.24.2 : le bouton lecture d'Odysee n'apparait parfois qu'apres 10 s (profil neuf, bandeau de consentement, API lente) ; avant : abandon apres 20 x 0,5 s
            autoClickIntervalMs: 1000, autoClickMaxAttempts: 120,
            playSelectors: ['button.button--play', '.button--play', 'button[aria-label="Jouer "]', 'button[aria-label="Jouer"]', 'button[aria-label="Play"]'],
        });
    }

    function runInsidePlayerFrame_sibnet() {
        runInsidePlayerFrameGeneric({
            label: 'Sibnet',
            playSelectors: ['.vjs-big-play-button', 'button.vjs-big-play-button'],
            // Cadence plus lente/plus longue qu'Odysee (defauts 500ms/20
            // tentatives) - sibnet passe par un plugin de pub VAST avant la
            // video (adCancelTimeout 10s, responseTimeout 20s cote site),
            // qu'un reclic trop frequent risque d'interrompre au lieu de le
            // laisser aboutir (cf. commentaire dans runInsidePlayerFrameGeneric).
            autoClickIntervalMs: 2000,
            autoClickMaxAttempts: 15, // ~30s
            reloadWatchdogMs: 30000
        });
    }

    // anime-sama (2026-10-01) : sibnet renvoie 403 meme dans le lecteur du
    // site lui-meme ; le lecteur par defaut du site est desormais ansembed.net
    // (JW Player, vraie balise <video> dans le meme document - clic sur
    // .jw-icon-display + seek verifies en vrai navigateur).
    // YouTube (v6.27) : pilote generique + sous-titres en francais - piste FR
    // si elle existe, sinon traduction automatique YouTube de la 1re piste
    // (anglais de preference). API du lecteur (#movie_player) lue cote page.
    function runInsidePlayerFrame_youtube() {
        runInsidePlayerFrameGeneric({ label: 'YouTube', playSelectors: ['.ytp-large-play-button'] });
        const doc = (typeof unsafeWindow !== 'undefined' && unsafeWindow.document) || document;
        // "Plus de videos" (bas du lecteur) masquait le bouton des reglages (v6.37).
        const hideCss = doc.createElement('style');
        hideCss.textContent = '.fullscreen-watch-next-entrypoint-wrapper,.ytp-pause-overlay{display:none!important}';
        (doc.head || doc.documentElement).appendChild(hideCss);
        let localSubsOn = false; // v7.11 : sous-titres du service local actifs -> on laisse ceux de YouTube tranquilles
        let tries = 0;
        const timer = setInterval(() => {
            if (++tries > 40) { clearInterval(timer); return; }
            const p = doc.getElementById('movie_player');
            if (!p || typeof p.getOption !== 'function') return;
            try { if (p.loadModule) p.loadModule('captions'); } catch (e) {}
            let list = [];
            try { list = p.getOption('captions', 'tracklist') || []; } catch (e) {}
            if (localSubsOn) { clearInterval(timer); return; }
            if (!list.length) return;
            const fr = list.find((x) => x.languageCode === 'fr');
            const src = fr || list.find((x) => /^en/.test(x.languageCode)) || list[0];
            try {
                p.setOption('captions', 'track', fr ? { languageCode: 'fr' } : { languageCode: src.languageCode, translationLanguage: { languageCode: 'fr', languageName: 'Francais' } });
                clearInterval(timer);
                console.log('[AnimeTracker v6] (YouTube) sous-titres en francais' + (fr ? '' : ' (traduction automatique depuis ' + src.languageCode + ')'));
            } catch (e) {}
        }, 1000);

        // v7.11 : sous-titres FR traduits depuis la piste chinoise par le service local (traduction/serve.js, 127.0.0.1:8787).
        // Service éteint ou en erreur -> on garde ceux de YouTube (ci-dessus), sans rien changer d'autre.
        (function localSubs() {
            const idm = location.pathname.match(/\/embed\/([\w-]{11})/);
            if (!idm) return;
            const url = 'http://127.0.0.1:8787/sub?v=' + idm[1];
            const sec = (h, mi, s, ms) => +h * 3600 + +mi * 60 + +s + +ms / 1000;
            const parse = (txt) => txt.split(/\r?\n\r?\n/).map((b) => { const x = b.match(/(\d+):(\d+):(\d+)\.(\d+) --> (\d+):(\d+):(\d+)\.(\d+)\r?\n([\s\S]+)/); return x && { s: sec(x[1], x[2], x[3], x[4]), e: sec(x[5], x[6], x[7], x[8]), t: x[9].trim() }; }).filter(Boolean);
            let cues = [], box = null, tries = 0, complete = false, gapBox = null;
            const GAP_MIN = 5; // s : au-delà, entre deux répliques, on signale « passage non sous-titré » (v7.15.1), seulement si la traduction est complète
            const tick = () => {
                const v = doc.querySelector('video'); if (!v || !box) return;
                applyBoxStyle();
                const t = v.currentTime, c = cues.find((q) => t >= q.s && t <= q.e + 0.3);
                box.textContent = c ? c.t : '';
                let gap = false;
                if (!c && complete) { let prev = null, next = null; for (const q of cues) { if (q.e < t) prev = q; else if (q.s > t) { next = q; break; } } gap = !!(prev && next && next.s - prev.e > GAP_MIN); }
                if (gap && !gapBox) {
                    gapBox = doc.createElement('div');
                    gapBox.title = 'Pas de sous-titres dans la vidéo pour ce passage (même la piste d’origine est vide)';
                    // pas d'innerHTML : YouTube impose Trusted Types (l'affectation échoue en silence)
                    const NS = 'http://www.w3.org/2000/svg', ic = doc.createElementNS(NS, 'svg');
                    ic.setAttribute('viewBox', '0 0 24 24'); ic.setAttribute('width', '16'); ic.setAttribute('height', '16'); ic.setAttribute('fill', 'none'); ic.setAttribute('stroke', 'currentColor'); ic.setAttribute('stroke-width', '2'); ic.setAttribute('stroke-linecap', 'round'); ic.setAttribute('stroke-linejoin', 'round'); ic.style.cssText = 'vertical-align:-3px;margin-right:6px';
                    ['M4 5h16v11H9l-5 4z', 'M3 3l18 18'].forEach((d) => { const pa = doc.createElementNS(NS, 'path'); pa.setAttribute('d', d); ic.appendChild(pa); });
                    gapBox.appendChild(ic); gapBox.appendChild(doc.createTextNode('passage non sous-titré'));
                    gapBox.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:' + (box.style.bottom || '4%') + ';z-index:2147483647;pointer-events:none;font:600 15px Arial,sans-serif;color:#cfd8dc;background:rgba(0,0,0,.6);border:1px solid #1de9d6;border-radius:6px;padding:5px 12px;display:none';
                    (doc.body || doc.documentElement).appendChild(gapBox);
                }
                if (gapBox) { gapBox.style.bottom = box.style.bottom || '4%'; gapBox.style.display = gap ? 'block' : 'none'; }
            };
            // Réglages du panneau (Sous-titres) : taille %, hauteur % du bas, contour px. Contour = cercle d'ombres noires (arrondi), liseré turquoise 1 px dehors.
            let styleKey = '';
            const applyBoxStyle = () => {
                if (!box) return;
                const gv = (n, d) => { try { const x = +GM_getValue(n, d); return isFinite(x) ? x : d; } catch (e) { return d; } };
                const k = (gv('subsSize', 100) || 100) / 100, bt = gv('subsBottom', 4), st = gv('subsStroke', 13);
                const key = k + '|' + bt + '|' + st; if (key === styleKey) return; styleKey = key;
                const sh = []; for (let i = 0; i < 24; i++) { const an = i * Math.PI / 12; sh.push((st * Math.cos(an)).toFixed(1) + 'px ' + (st * Math.sin(an)).toFixed(1) + 'px 0 #000'); }
                box.style.cssText = 'position:fixed;left:8%;right:8%;bottom:' + bt + '%;text-align:center;z-index:2147483647;pointer-events:none;font:800 clamp(' + 24 * k + 'px,' + 4.6 * k + 'vw,' + 44 * k + 'px)/1.5 Arial,sans-serif;color:#fff;text-shadow:' + sh.join(',') + ';filter:drop-shadow(1px 0 0 #1de9d6) drop-shadow(-1px 0 0 #1de9d6) drop-shadow(0 1px 0 #1de9d6) drop-shadow(0 -1px 0 #1de9d6)';
            };
            const activate = () => {
                localSubsOn = true;
                // le minuteur ci-dessus peut recharger les sous-titres YouTube après le unload : on les masque aussi (v7.13.2)
                const noYt = doc.createElement('style'); noYt.textContent = '.ytp-caption-window-container{display:none!important}';
                (doc.head || doc.documentElement).appendChild(noYt);
                try { const p = doc.getElementById('movie_player'); if (p && p.unloadModule) p.unloadModule('captions'); } catch (e) {}
                box = doc.createElement('div');
                applyBoxStyle();
                (doc.body || doc.documentElement).appendChild(box);
                setInterval(tick, 200);
                console.log('[AnimeTracker v6] (YouTube) sous-titres FR du service local');
            };
            const poll = async () => {
                const v = doc.querySelector('video');
                try {
                    const r = await gmRequest({ method: 'GET', url: url + '&t=' + Math.floor(v ? v.currentTime : 0), timeout: 8000 });
                    if (r.status === 200 || r.status === 206) { cues = parse(r.responseText); complete = r.status === 200; if (cues.length && !box) activate(); }
                    if (r.status === 200 || (r.status >= 400 && r.status !== 429)) return; // complet, ou service sans clé / en échec : repli YouTube
                } catch (e) { if (++tries < 400) setTimeout(poll, 15000); return; } // service éteint : on revient voir (démarrage manuel ou automatique après coup)
                if (++tries < 400) setTimeout(poll, 6000); // 202/206/429 : traduction en cours, on revient voir
            };
            setTimeout(poll, 1500);
        })();
    }

    function runInsidePlayerFrame_ansembed() {
        runInsidePlayerFrameGeneric({
            label: 'Ansembed',
            playSelectors: ['.jw-icon-display', '.jw-display-icon-display']
        });
    }

    // ===== Turbo (v7.17.0) / prechargement (v7.18.0) : fonctions DECLAREES (hoistees, utilisables par le bloc en tete) =====
    function turboKey(src) { return (/\/streams\/([0-9a-f]{40})\//.exec(src || '') || [])[1] || null; }

    // Telecharge tout le fichier en morceaux Range paralleles ; renvoie un Blob ou leve une erreur.
    async function turboFetch(src, L, onPct) {
        const t0 = Date.now(), CHUNK = 8 << 20, PAR = 6, MAXMS = 240000;
        const r0 = await fetch(src, { headers: { Range: 'bytes=0-0' } });
        const m = /\/(\d+)$/.exec(r0.headers.get('content-range') || '');
        let total = m ? +m[1] : 0;
        if (!total) { // Content-Range non expose au CORS : taille depuis l'API publique Odysee (claim_id lu dans l'URL du flux)
            const id = turboKey(src);
            if (id) {
                const j = await (await fetch('https://api.na-backend.odysee.com/api/v1/proxy?m=claim_search', { method: 'POST', body: JSON.stringify({ jsonrpc: '2.0', method: 'claim_search', params: { claim_id: id }, id: 1 }) })).json();
                total = +(((j.result || {}).items || [])[0] || { value: { source: {} } }).value.source.size || 0;
            }
        }
        if (!total) throw new Error('taille inconnue (HTTP ' + r0.status + ')');
        if (total > TURBO_MAX_BYTES) throw new Error('fichier trop lourd (' + Math.round(total / 1048576) + ' Mo) : garde memoire, lecture normale');
        const n = Math.ceil(total / CHUNK), parts = new Array(n);
        let next = 0, done = 0, loaded = 0, failed = null, lastLog = 0;
        L('debut : ' + (total / 1048576).toFixed(0) + ' Mo en ' + n + ' morceaux, ' + PAR + ' connexions');
        const worker = async () => {
            while (!failed) {
                const i = next++; if (i >= n) return;
                const a = i * CHUNK, b = Math.min(total - 1, a + CHUNK - 1);
                for (let k = 0; ; k++) {
                    try {
                        const r = await fetch(src, { headers: { Range: 'bytes=' + a + '-' + b } });
                        if (r.status !== 206) throw new Error('HTTP ' + r.status);
                        const buf = await r.arrayBuffer();
                        if (buf.byteLength !== b - a + 1) throw new Error('taille ' + buf.byteLength);
                        parts[i] = buf; done++; loaded += buf.byteLength; break;
                    } catch (e) { L('morceau ' + i + ' essai ' + (k + 1) + ' : ' + e); if (k >= 5 || Date.now() - t0 > MAXMS) { failed = e; return; } await new Promise((ok) => setTimeout(ok, 1000 * (k + 1))); }
                }
                const now = Date.now();
                if (onPct) onPct(Math.round(done * 100 / n));
                if (now - lastLog > 10000) { lastLog = now; L(Math.round(done * 100 / n) + ' % - ' + (loaded * 8 / 1e6 / ((now - t0) / 1000)).toFixed(1) + ' Mb/s moyen'); }
                if (now - t0 > MAXMS) { failed = new Error('delai depasse'); return; }
            }
        };
        await Promise.all(Array.from({ length: PAR }, worker));
        if (failed) throw failed;
        const secs = (Date.now() - t0) / 1000;
        L('termine en ' + secs.toFixed(0) + ' s (' + (total * 8 / 1e6 / secs).toFixed(1) + ' Mb/s)');
        return new Blob(parts, { type: 'video/mp4' });
    }

    // Le lecteur demande si l'iframe de prechargement a deja (ou est en train de telecharger) cet episode.
    // Renvoie l'URL blob: prete, ou null (pas de reponse en 0,6 s -> telechargement normal).
    function turboAsk(key, L) {
        return new Promise((resolve) => {
            if (!key || typeof BroadcastChannel === 'undefined') { resolve(null); return; }
            const bc = new BroadcastChannel('vc-turbo');
            let pending = false, t1 = null, t2 = null;
            const end = (u) => { clearTimeout(t1); clearTimeout(t2); bc.close(); resolve(u); };
            bc.onmessage = (e) => {
                const d = e.data || {};
                if (d.a !== key) return;
                if (d.url) end(d.url);
                else if (d.fail) end(null); // v7.18.4 : prechargement abandonne : inutile d'attendre 200 s
                else if (d.pending && !pending) { pending = true; clearTimeout(t1); L('episode en cours de telechargement par le prechargement : attente'); t2 = setTimeout(() => end(null), 200000); }
            };
            bc.postMessage({ q: key });
            t1 = setTimeout(() => end(null), 600);
        });
    }

    // Iframe cachee de l'episode suivant : lance la lecture muette le temps de lire l'adresse du fichier, puis la coupe
    // et telecharge le fichier (turbo) ; le Blob reste ici (URL blob: valable tant que cette iframe vit) et est propose au lecteur.
    function runPreloadFrame() {
        const L = (m) => console.log('[AnimeTracker v6] (turbo suivant) ' + m);
        L('demarre');
        let n = 0, key = null, url = null, fail = false;
        const bc = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('vc-turbo') : null;
        if (bc) bc.onmessage = (e) => { const d = e.data || {}; if (d.q && d.q === key) bc.postMessage(url ? { a: key, url: url } : fail ? { a: key, fail: true } : { a: key, pending: true }); };
        const iv = setInterval(() => {
            const v = document.querySelector('video');
            if (v) {
                try { v.muted = true; v.volume = 0; } catch (e) {}
                const src = v.currentSrc || '';
                if (/^https:\/\/[^/]*odycdn\.com\/.+\.mp4/.test(src) && turboKey(src)) {
                    clearInterval(iv); key = turboKey(src);
                    v.pause(); try { v.removeAttribute('src'); v.load(); } catch (e) {}
                    turboFetch(src, L, null).then((blob) => { url = URL.createObjectURL(blob); L('pret'); if (bc) bc.postMessage({ a: key, url: url }); }).catch((e) => { fail = true; L('abandon : ' + e); if (bc) bc.postMessage({ a: key, fail: true }); });
                    return;
                }
                if (v.paused) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
            } else { const b = document.querySelector('button.button--play, .button--play, button[aria-label="Play"]'); if (b) b.click(); }
            if (++n > 240) clearInterval(iv);
        }, 500);
    }
