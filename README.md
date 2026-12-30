# Survey interface

Static, dependency-free Telegram Mini App. Publish only this directory.
No survey questions, answers, identities, credentials or bot configuration belong here.

The bot provides a short-lived session and survey manifest at runtime through the
URL fragment. The interface removes its payload from the address and does not
use analytics, cookies, browser storage or external API endpoints. Results are
returned only through Telegram.WebApp.sendData from a reply-keyboard launch.

Open the app from the bot to participate. A direct browser visit has no survey.
