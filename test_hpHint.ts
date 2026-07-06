# Card Battle Companion — Phone-Only Setup (No Computer Needed)

This path does the ENTIRE setup — including getting the card database — through your
phone's web browser, using a free tool called **GitHub Codespaces**. Everything from
before still applies (same commands, same steps); the only thing that changes is *where*
you type them.

## What GitHub Codespaces actually is

Think of it as a computer that lives on the internet instead of on your desk. You reach
it through a browser tab, and inside that tab is a real Terminal (the same kind
described in the beginner guide) plus a full working computer behind it — already has
Python and the other tools installed. You never touch a physical computer; your phone is
just the window you're looking through.

It's free for a reasonable amount of personal use (GitHub gives every account a monthly
allowance of free hours, more than enough for this project).

---

## Step 1: Create a free GitHub account

If you don't already have one: open **github.com** in your phone's browser, tap **Sign
up**, and follow the prompts. (GitHub is the company; you'll use their website the whole
time, on your phone.)

## Step 2: Create a place to put the code ("a repository")

A **repository** ("repo" for short) is just a folder that lives on GitHub.

1. On github.com, tap the **+** icon (top right) → **New repository**.
2. Give it any name, e.g. `card-companion`.
3. Leave everything else as default, tap **Create repository**.

## Step 3: Upload the project files into it

You have the `card-battle-companion.zip` file I gave you earlier. Unzip it first — most
phones can do this from the Files/Downloads app by tapping the zip and choosing
"Extract" or "Unzip."

Then, on your new repo's GitHub page:

1. Tap **Add file** → **Upload files**.
2. Select all the files/folders you just unzipped (your phone's file picker may only let
   you upload a batch at a time — that's fine, repeat as needed).
3. Scroll down, tap **Commit changes** (this just means "save").

## Step 4: Open a Codespace — this is your "computer"

1. On your repo's page, tap the green **Code** button.
2. Tap the **Codespaces** tab, then **Create codespace on main**.
3. Wait about 30-60 seconds. A code editor with a Terminal panel opens — that Terminal
   is exactly the same kind of Terminal described in the beginner guide, just reached
   through your browser instead of installed on a laptop.

## Step 5: Run the exact same commands as before

Tap into the Terminal panel at the bottom of the screen and type these one at a time,
same as the beginner guide describes — press Enter after each:

```
cd tools
pip install requests
python3 build_local_db.py --game pokemon --limit 500
python3 build_local_db.py --game yugioh --limit 500
python3 build_local_db.py --game magic --limit 500
```

You now have your three card database files — `cards_pokemon.json`, etc. — sitting
inside your Codespace. Move them into the `app/assets/` folder using the file browser on
the left side of the screen (drag and drop works, same as any file manager).

## Step 6: Building the actual phone app (later step, same Codespace)

When you're ready for the app-building steps, you run them here too — same commands as
the main guide:

```
npx create-expo-app@latest card-companion --template blank-typescript
cd card-companion
npx expo install expo-camera expo-speech expo-speech-recognition expo-network react-native-tcp-socket
```

Then for building the installable app onto your phones, use **EAS cloud build** (this
was always cloud-based, so it fits perfectly here too — no Xcode or Android Studio
needed anywhere in this path):

```
npm i -g eas-cli
eas build --profile development --platform android
eas build --profile development --platform ios
```

EAS will give you a **download link** when each build finishes — open that link directly
on the phone you want to install it on, and it installs like any app.

---

## Being honest about what's easier and what isn't

- **Easier:** you truly never need to own or borrow a physical computer. Everything
  above works from a phone browser, start to finish.
- **Not easier:** typing multi-line commands on a phone's on-screen keyboard is genuinely
  more fiddly than a real keyboard — that friction doesn't go away, it just moves. Where
  possible, use copy-paste instead of retyping (you can copy each command block above).
- **Tip:** this is much more comfortable on a tablet if you have one, since Codespaces
  is really a small code-editor screen — a bigger screen helps a lot even if it's still
  "not a computer" in the traditional sense.
