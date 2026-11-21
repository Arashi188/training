# Voice QA - Phase 5

## Scope
Manual QA for "Talk to your tutor" voice conversation (Phase 5). No automated QA run started by this pass.

## Safety / setup
- Use **staging only** (`qhadntzjzzgnfwktcbpq`). Do not test against production.
- Use a test learner account with access to a published lesson.
- Microphone requires **HTTPS** (or `localhost`). For phone testing against local dev, use the optional tunnel script only when needed.
- The tunnel makes your local dev server publicly reachable while running. Do not expose production secrets or real sensitive data.

## Optional HTTPS tunnel (phone testing)
Prerequisite: `cloudflared` (recommended) or `ngrok` already installed.

1. Start the app locally:
   ```bash
   npm run dev
   ```
2. In another terminal, start the optional tunnel:
   ```bash
   npm run dev:staging:tunnel
   ```
3. Read the warning printed by the script. Keep the tunnel running only while testing.
4. Open the HTTPS URL printed by the tunnel tool on your phone.
5. Stop with `Ctrl+C` when done. Confirm the tunnel process exits.

## Test script

### A. Chrome on Android
1. Open the HTTPS staging/tunnel URL in Chrome Android. Sign in as a test learner.
2. Open an accessible lesson and tap **Ask tutor**.
3. Tap the mic button. Confirm the microphone explanation screen appears before the first browser permission prompt.
4. Tap **Continue** and allow microphone permission.
5. Verify state changes: **Listening** while speaking, interim transcript appears, then editable transcript is shown.
6. Wait ~2.5s silence with auto-send on: confirm it sends automatically. Repeat with auto-send off in Voice settings: confirm it does not auto-send.
7. Tap transcript to edit before sending; confirm auto-send is paused until you tap **Send**.
8. Ask a lesson question. Confirm response streams as text and spoken sentences start before full response completes (voice mode).
9. While tutor is speaking, tap mic/Interrupt (barge-in). Confirm speech stops and listening starts.
10. Tap **New conversation** and **Delete conversation**. Confirm deletion succeeds.
11. Deny mic permission in a fresh session/incognito profile: confirm clear text fallback message and text input still works.
12. Confirm "Resume reading from where we stopped" appears after conversation idle and returns to lesson.

### B. Chrome on desktop
1. Open staging URL on `localhost` or HTTPS. Sign in as test learner.
2. Run steps A2-A12. Verify keyboard Enter sends text, Shift+Enter inserts newline.
3. Check voice settings: recognition language, voice mode (push-to-talk/toggle), speed slider, persona, auto-send, captions, test voice.
4. Verify captions appear during spoken reply when captions are on.
5. Verify Wake Lock is requested during active conversation where supported (no sleep during active listen/think/speak; best-effort check).

### C. Safari on iPhone
1. Open HTTPS staging/tunnel URL in Safari iOS. Sign in.
2. Tap **Ask tutor** and mic. Confirm permission prompt and explanation screen.
3. If speech recognition is unavailable/limited, confirm clear text fallback and no crash.
4. If available, verify listening, interim transcript, edit-before-send, auto-send silence, send, and spoken reply.
5. Verify barge-in stops speech. Verify text input remains usable.
6. Confirm no audio is stored by app (privacy copy visible in Privacy page).

### D. Edge
1. Open staging URL in Microsoft Edge desktop.
2. Repeat Chrome desktop checks: mic permission, listening/thinking/speaking states, interim transcript, edit before send, auto-send silence, barge-in, sentence-by-sentence spoken streaming, captions, voice settings.
3. Verify unsupported/denied mic shows clear text fallback.

### E. Firefox
1. Open staging URL in Firefox desktop.
2. Confirm tutor drawer opens and text Q&A works.
3. Tap mic: expect unsupported speech recognition message/fallback ("Speech recognition is not supported in this browser. You can still type your question."). No crash.
4. Confirm Read Aloud/TTS behavior separately if supported by browser; text fallback remains primary for STT.

## Pass criteria
- Full spoken conversation works end-to-end in supported Chrome path: listen, edit-before-send, auto-send, thinking, spoken streaming reply, barge-in.
- Unsupported browsers show clear text fallback.
- No audio stored by CCTSRC; privacy page contains voice section.
- Conversation can be deleted by learner.
- No raw provider/secrets errors shown to learner.

## Known limitations / notes
- Browser speech recognition quality varies by device, accent, network, and browser vendor.
- `en-NG` is requested by default; fallback to `en-GB`/`en-US` may be needed depending on browser support.
- Firefox has no Web Speech Recognition; text fallback is expected.
- Wake Lock is best-effort and may be unavailable on some browsers.
