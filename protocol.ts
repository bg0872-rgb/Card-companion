# Card Battle Companion — Beginner's Guide (Every Term Explained)

## First, an honest heads-up

This project — an app with a camera that reads cards, voice commands, and two phones
talking to each other — is a real piece of software. Even with every term explained,
getting it fully running involves installing developer tools and occasionally fixing
error messages, the way any new skill has a learning curve. That's not a reason to not
try — plenty of people learn this with no prior experience — but it's fair to know
upfront that this is more like "learning to cook a real meal" than "microwaving
dinner." Budget patience, not just time.

The **best way to actually do this** is interactively, with someone (or something) that
can run commands with you and read the exact error if one shows up — a screenshot of an
error means a lot more than a guess. If you have access to **Claude Code** (a version of
Claude that can work directly on your computer, run commands, and fix problems as they
come up), that's the easiest path: you'd literally ask it to do each step, and it drives
your computer's Terminal for you, explaining what's happening as it goes. This document
is the fallback for doing it solo.

---

## Words you'll see a lot

| Word | What it actually means |
|---|---|
| **Command** | A line of text you type into Terminal, then press Enter. The computer reads it and does something. |
| **Terminal** (Mac) / **Command Prompt** (Windows) | An app already on your computer for typing commands. Search for "Terminal" (Mac) or "cmd" (Windows) the same way you'd search for any app. |
| **Python** | A programming language — think of it as one "language" a computer can understand, like English vs. French. Some tools are written in Python. |
| **"Run a Python command"** | Type something starting with `python3`, press Enter. That's it — you're not writing code, just typing one line someone already wrote for you. |
| **npm / Node.js** | Another tool, for a different programming language (JavaScript), that the app itself is built with. |
| **Install** | Download + set up a piece of software on your computer, same idea as installing an app on your phone, just usually done by typing a command instead of tapping a button. |
| **Repository / "repo" / "the code"** | A folder full of the actual files that make up the app. |
| **Dev build** | A special version of an app you build yourself and put on your phone, instead of downloading a finished one from the App Store. Needed here because this app uses the camera, microphone, and networking in ways that require it. |

---

## Step 1: Get a card database onto your computer

**What this step actually does:** the app needs to know what cards exist (their names,
attack power, etc.) before it can recognize any. This step downloads that information
from the internet, once, and saves it as a file.

1. Open **Terminal** (Mac) or **Command Prompt** (Windows) — search for it like any app.
2. Type this (or copy-paste it) and press Enter:
   ```
   cd companion/tools
   ```
   This just means "go into the `tools` folder" — like double-clicking into a folder in
   Finder/File Explorer, but typed instead of clicked.
3. Type this and press Enter — this installs a small helper tool the script needs:
   ```
   pip install requests
   ```
   (`pip` is Python's own "install an app" tool. This one lets Python talk to the internet.)
4. Now run the actual download. Type this and press Enter:
   ```
   python3 build_local_db.py --game pokemon --limit 500
   ```
   You'll see text scroll by — that's it working. When it stops and says something like
   "Wrote 500 cards to cards_pokemon.json", it's done.
5. Do the same thing for the other two games, one at a time:
   ```
   python3 build_local_db.py --game yugioh --limit 500
   python3 build_local_db.py --game magic --limit 500
   ```

That's what "one Python command per game" meant — three lines like the one above, one
for Pokémon, one for Yu-Gi-Oh, one for Magic, each downloading that game's card list.

You should now have three files: `cards_pokemon.json`, `cards_yugioh.json`,
`cards_magic.json`. Move them into the `companion/app/assets/` folder (drag and drop in
Finder/File Explorer is fine — you don't need a command for this part).

---

## Step 2 onward: here's where it gets genuinely technical

Steps 2-6 in the original guide — creating the app project, installing Xcode or Android
Studio (multi-gigabyte downloads from Apple/Google), and building the app onto your
phones — are real app development, not something a glossary alone makes easy. This isn't
me being discouraging; it's the honest shape of the task.

**Your realistic options from here:**

1. **Do it with Claude Code**, if you have access to it — walk through each remaining
   step live, on your actual computer, with real error messages fixed as they appear.
   This is genuinely the easiest path for a newbie, because static instructions can't
   react to what your specific computer shows you.
2. **Find someone with coding experience** — a friend, a computer science student, a
   freelancer — to handle steps 2-6 (usually a few hours of work for someone who's done
   it before). You've already done the hard creative/design part; this is just assembly.
3. **Learn it as a project** — genuinely doable, plenty of people start exactly here with
   zero experience, but expect it to take real time (days to weeks of occasional
   tinkering, not one sitting), and expect to hit error messages you'll need to search
   for or ask about one at a time.

None of these are wrong. It depends how much you want this to be a learning project
versus wanting to just play the game.
