# Playing together

## What you need

* Everybody opens the **same web address** of the game: the GitHub Pages copy. The copy inside Claude blocks player-to-player
  connections, and its Squad tab says so.
* Nothing else. There is no server of ours, no account and no key. Players find each other through public Nostr relays (the
  Trystero library) and then talk directly, headset to headset (WebRTC).
* If the relays cannot be reached (some school or work Wi-Fi blocks them) the Squad tab gives up after 12 seconds with a message.

## Host and join

At headquarters, on the console, open the **Squad** tab.

* **HOST PRIVATE** makes a room with a 4-letter code, shown as "Connected: room ABCD". Tell your friends the code.
* Friends type the code on the keypad and press **JOIN**.
* **QUICK MATCH** puts you in the one public room.
* **LEAVE SQUAD** leaves. Joining again with the same code puts you back.
* The list shows everybody in the room: name, character, level, health, and who is the squad leader.
* Pick your character before or after joining (the shrine or the Collection tab): everybody sees the change.

Up to about 4 players. More may connect, but nothing has been tuned or tried beyond that.

## Who decides what

* Each player runs their own body and attacks.
* **One player runs the enemies**: the squad leader in the open world, and whoever pressed DEPLOY in a mission (only the leader may).
  Everybody else is shown that player's enemies ten times a second.
  (Fixed in 0.27.5: outside a mission, guests were discarding the leader's enemies, so only the leader saw the open world's demons.)
* When you hit an enemy your game tells the host, and the host applies it. The host refuses reports that cannot be real
  (not a number, more than any hero can do, absurd knockback, endless stuns).
* Enemy shots and shockwaves are announced to everyone; each player's own game decides whether THEY were hit.
* Kill and mission rewards go to everybody.

There is no separate server, so this is as far as "server authority" goes: the host is one of the players.

## What the others see of you

Your body, hands and fingers; your character; your shots; and, since 0.23, the rings, flashes, bursts, lightning and beams your
hero makes (Gamma Clap waves, Ragnarok's blast, Thunder Wave, web lines, optic beams, claw marks...). Gamma Breaker is drawn
bigger for everybody during Gamma Overload. Since 0.27.5 a car or a piece of rubble he is holding is drawn in his hand for everybody.

Not sent: small sparks and smoke, Bastion's hammer and Razorback's glowing blades on the body other players see, Ragnarok's
lingering field sparks, and floating damage numbers (each player sees numbers for their own hits only).

## If someone drops

They vanish from the others' games. If the mission host drops, the mission ends for the guests and everyone can start another.
One player's connection trouble does not stop the others.
