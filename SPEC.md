# German Quest: week 1 spec

## Learner
An adult beginner with an Arabic and English background and an interest in dentistry.
Two sessions of about 20 minutes a day. Wants visible progress, aiming at B1 and later B2/C1.

## Product
Installable offline PWA. Vanilla HTML/CSS/ES modules, no build step, no framework, no CDN, no analytics,
no account. Hosted as static files on GitHub Pages under a sub-path, so ALL URLs are relative.
Public repo: no personal data and no secrets in it.

Files:
- index.html, styles.css, manifest.webmanifest, sw.js, icons/
- js/ (modules; pure logic in js/core/ with no DOM so node:test can import it)
- content/week1.json, content/extra.json
- audio/*.mp3 (generated) and audio/index.json: {"exact German text": "file.mp3"}
- vendor/ (ts-fsrs ES module with its MIT licence)
- scripts/ (audio generation, content validation), tests/ (node --test)

## Features
1. Today screen: morning and evening session for the current day, bonus, clear next button, progress.
2. Small steps of 3-7 minutes. Resume mid-session after closing.
3. Placement / test-out: each day can be skipped by passing its check (>= 80%). Passed items enter review.
4. Review with FSRS (ts-fsrs). Every noun shows der/die/das. Missed days cost nothing: cap reviews per session.
5. Exercise types: teach card, choose, listen-and-choose, dictation, arrange words, type the sentence,
   translate, speak (Web Speech API de-DE, always skippable, with self-rating fallback).
6. English by default. A button reveals Arabic on any item that has it. Arabic text uses dir="rtl".
7. "Can do" list that ticks off as days are completed. Sunday/weekly test (day 7). Monthly voice
   recording (MediaRecorder, stored in IndexedDB, playback and compare).
8. Rewards after finishing a day: comedy-drama story scene (audio, tap for translation) with a choice;
   mini games: German Wordle (5 letters, umlauts on keyboard) and der/die/das sprint.
9. Side quests: dental and general medical (history taking). One in week 1 of each, optional.
10. Conversation partner: optional, user pastes own Gemini API key, stored only on the device
    (never exported in backup, never in the repo). Role-play scenarios per day at A1 level. Fixes the
    biggest mistake after each reply, lists the rest at the end. Warn: no real patient or personal data;
    free tier data may be used by Google. Clear error messages for bad key, quota, offline.
11. Backup export/import as JSON file.
12. Audio: play audio/ file when present, otherwise speechSynthesis de-DE. Slow-speed button.
13. No lives, leaderboards or lost streaks.

## Content schema (content/week1.json)
{
 "items": [ {"id":"w-hallo","type":"word"|"phrase"|"sentence","de":"der Name","en":"name",
             "ar":"الاسم","article":"der"|"die"|"das"|null,"plural":"die Namen"|null,"note":""|null} ],
 "days": [ {"day":1,"title":"","canDo":["I can ..."],
   "morning":[step], "evening":[step],
   "check":[exercise],            // test-out, 8-10 exercises
   "scene":{"id":"s1","title":"","lines":[{"speaker":"","de":"","en":"","ar":""}],
            "question":{"prompt":"","options":[{"text":"","en":"","reply":""}]}},
   "roleplay":{"title":"","goal":"","opening":"German first line","systemHint":"scenario for the AI"} } ],
 "sidequests":[ {"id":"","kind":"dental"|"medical","unlockDay":2,"title":"","steps":[step]} ]
}
step = {"id":"d1m1","title":"","minutes":5,"exercises":[exercise]}
exercise, one of:
 {"type":"teach","itemId":""}
 {"type":"explain","title":"","body":"plain English, short","arBody":""|null,"examples":[{"de":"","en":""}]}
 {"type":"choose","prompt":"","options":["",""],"answer":0,"itemId":""|null,"why":""|null}
 {"type":"listen","de":"","options":["",""],"answer":0,"itemId":null}
 {"type":"dictation","de":"","en":""}
 {"type":"arrange","de":"Ich heiße Sam.","en":"My name is Sam.","tiles":["Ich","heiße","Sam"],"alts":[]}
 {"type":"type","prompt":"English or instruction","answers":["Ich bin Student."]}
 {"type":"speak","de":"","en":""}
"answer" is the index of the correct option. Any exercise may carry "itemId" for review.
content/extra.json: {"wordle":["APFEL"...], "nouns":[{"de":"Zahn","article":"der","en":"tooth"}]}
The learner's character is called by a neutral name the learner can set; in text use {name}.
Audio is not generated for lines containing {name}.

## Quality bar
German must be correct and natural. Arabic must be correct Modern Standard Arabic. A1 level.
Each morning or evening session is about 20 real minutes of work for a beginner.
Mobile first (360px wide), dark mode, large touch targets, keyboard usable.
