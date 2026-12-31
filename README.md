# Rocket Cars

**🚀 Live site: [mehdi-raza-011.github.io/Rocket-Cars](https://mehdi-raza-011.github.io/Rocket-Cars/)**

A fictional battle-car dealership: a storefront where you can repaint cars on a live LED board, and an admin dashboard that runs on the same data. Plain HTML, CSS and JavaScript, with no frameworks, build step or server.

![Rocket Cars](assets/social.png)

## What it does

**Storefront**
- LED board that redraws any car in ten paint finishes, drawn on canvas
- Inventory with search, filters and sorting, kept in the URL so results can be shared
- Compare up to three cars, save favourites and estimate monthly payments
- Quote, trade-in and contact forms with inline validation
- Profiles where customers follow their requests, with no passwords

**Admin dashboard**
- Revenue, sales and stock overview with charts drawn in SVG
- Add, edit, delete and undo for cars and customers, plus photo upload
- Record sales (stock updates automatically) and export them as CSV
- Requests sent from the storefront arrive here, with a status the customer can see

Works on phones, by keyboard and in dark or light theme, and respects reduced-motion settings.

## Try it

Open the [live site](https://mehdi-raza-011.github.io/Rocket-Cars/login.html) and choose **Demo customer** or **Demo admin**.

To run it locally:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

## Structure

```text
*.html            one file per page
css/style.css     design tokens and components
js/store.js       data layer (localStorage) and profiles
js/led.js         LED board renderer
js/ui.js          shared interface: cards, forms, toasts, theme
js/<page>.js      one script per page
assets/           font, icon, social image
```

## Good to know

This is a front-end demo. All data stays in the visitor's own browser, so requests don't travel between devices, and profiles are not a security feature: anyone can open the demo admin. A real deployment would replace `js/store.js` with a server.

The original version is on the [`v1-original`](https://github.com/mehdi-raza-011/Rocket-Cars/tree/v1-original) branch.

Student project, not affiliated with or endorsed by Psyonix or Epic Games. The [Saira](https://github.com/Omnibus-Type/Saira) typeface is used under the SIL Open Font License.
