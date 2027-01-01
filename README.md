# German Quest

An offline web app for learning German: a comedy-drama story, review, speaking practice and
dental and medical side quests. Week 1 (A1) is included.

## Put it online
1. Merge the pull request into `main`.
2. Repository **Settings → Pages → Deploy from a branch → `main` / `(root)` → Save**.
3. After a minute or two, open https://jakyiq.github.io/german-quest/

## Install on your phone
- Android (Chrome): open the link, menu **⋮ → Install app** or **Add to Home screen**.
- iPhone (Safari): **Share → Add to Home Screen**.

## Conversation partner (optional)
Create a free key at https://aistudio.google.com/apikey and paste it in the app's settings.
It stays on your device. Never type real patient or personal details: Google may use free-tier data.

## Your progress
It is stored only on your device. Export a backup from the app now and then.

## Development
`npm test`, `node scripts/validate-content.mjs`, `python3 -m http.server` to run locally.
After changing German text, regenerate audio (see `scripts/make-audio.py`).

## Credits
- Voice: [Thorsten-Voice](https://github.com/thorstenMueller/Thorsten-Voice) (CC0), generated with Piper.
- Scheduling: [ts-fsrs](https://github.com/open-spaced-repetition/ts-fsrs) (MIT).
- Lessons and story: written for this app with AI, not yet checked by a native speaker.
