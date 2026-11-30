<p align="center">
  <img width="48" height="48" alt="FRAPP Logo" src="https://github.com/user-attachments/assets/5e1b953c-1093-43d2-b5f4-018a08ff1336" />
</p>

<h1 align="center">FRAPP</h1>
<p align="center">
  <a href="https://github.com/brianali-codes/frapp"><img src="https://img.shields.io/github/downloads/brianali-codes/frapp/total.svg" alt="Github All Releases" /></a>
  <a href="https://choosealicense.com/licenses/gpl-3.0/"><img src="https://img.shields.io/badge/License-GPL--3.0-blue.svg" alt="GPL-3.0 License" /></a>
  <img src="https://img.shields.io/badge/Latest_version-v1.1.6-green" alt="Latest Version v1.1.6"/>
</p>
<p align="center">
  <a href="#about">About</a> •
  <a href="#features-some-features-are-still-being-worked-on">Features</a> •
  <a href="#deployment">Deployment</a> •
  <a href="#running-locally">Running Locally</a> •
  <a href="https://github.com/brianali-codes/frapp/issues/new?assignees=&labels=enhancement&projects=&template=feature_request.md" target="_blank">Request Feature</a> •
  <a href="https://github.com/brianali-codes/frapp/issues/new?assignees=&labels=bug&projects=&template=feature_request.md" target="_blank">Report Bug</a> •
  <a href="https://choosealicense.com/licenses/GPL-3.0/" target="_blank">License</a>
  
</p>
<p align="center">
  <strong>FRAPP (Freebie Radar App) aggregates the latest video game giveaways and premium game deals in one clean interface.</strong><br>
  Never miss a limited-time offer or massive discount across major distribution platforms, powered by the GamerPower and CheapShark APIs.
</p>

<p align="center">
  <a href="https://rankcert.com/product/frapp" target="_blank" rel="nofollow noopener">
    <img src="https://rankcert.com/badge/frapp?style=card&theme=light" alt="Frapp - Certified on RankCert" width="250" height="70" />
  </a>
  
  <a href="https://rookieenough.github.io/Orion-Data/redirect.html?id=frapp&icon=https%3A%2F%2Fraw.githubusercontent.com%2FBrianali-codes%2FFrapp%2Frefs%2Fheads%2Fmain%2Fassets%2Fimages%2FFRAPP_ICON1.png" target="_blank" rel="nofollow noopener">
    <img src="https://raw.githubusercontent.com/RookieEnough/Orion-Store/refs/heads/main/assets/orion-badge.png" alt="Get it on Orion Store" width="250" height="70" />
  </a>
  
  <a href="https://ko-fi.com/brianalicodes" target="_blank">
  <img width="250" height="70" alt="buymeacofee" src="https://github.com/user-attachments/assets/5eadacfb-c20e-48d9-b592-a306c96e5833" />
  </a>

</p>

<div style="display: flex;" align="center">


<img width="1920" height="1080" alt="1" src="https://github.com/user-attachments/assets/f0acb5a1-c4a7-4019-8a5a-aedc54593df0" />
<img width="1920" height="1080" alt="2" src="https://github.com/user-attachments/assets/6a89c8fe-660d-4722-adde-76ed99a5d035" />
<img width="1920" height="1080" alt="3" src="https://github.com/user-attachments/assets/64a69ade-103b-42a6-8235-9bea3e31761e" />
<img width="1920" height="1080" alt="4" src="https://github.com/user-attachments/assets/f71fd1aa-fd1f-4397-bcd1-ce3fd3489fc0" />
<img width="1920" height="1080" alt="5" src="https://github.com/user-attachments/assets/70e0a628-9ff5-43a8-8501-6d57a1cd3a4c" />

  
</div>



## About

> [!NOTE]  
> **Contributions are welcome.** If you want to help improve the application, optimize the performance, or add new features, feel free to fork the repository and submit a pull request.

FRAPP acts as a centralized messenger for deal-hunting and budget gaming. It monitors platforms like Steam, Epic Games Store, GOG, and itch.io, tracking both 100% free giveaways and active premium game discounts so you can expand your library without scouring multiple storefronts daily.

<h1></h1>




## Features (Some features are still being worked on):

- Claim game giveaways when stores avail them.
- Claim game deals when stores update prices.
- Favorite your game deals and giveaways to keep an eye on their prices or availability.
- Filter your games by Store and (or) platform
- Privacy focus due to serverless nature.
- Reminder notifications to remind users when game giveaways or deals are free.
- Zero ads and trackers.
- Modern UI and UX.
- Bug report functionality to help improve the app.
- Dark and Light Mode support.
- Support for 8 languages, read the <a href="https://github.com/Brianali-codes/Frapp/blob/main/CONTRIBUTING.md">Contribution Guide<a/> to contribute on more languages
 


## Deployment

This is a mobile application built with [Expo](https://expo.dev) using [`create-expo-app`](https://www.npmjs.com/package/create-expo-app). 

To get started, fork this repository to your own GitHub account and clone it to your machine.



## Running Locally

Follow these steps to set up the development environment:

1. **Clone the project**


  ```bash
   git clone https://github.com/Brianali-codes/Frapp.git
  ```
- or if you forked the project 
 
  
  ```bash
  git clone https://github.com/YourUsername/Brianali-codes/Frapp.git
  ```
2. **Go to the project directory**

  ```bash
  cd Frapp
  ```

3. **Install dependencies and Expo cli globally or Locally**

  ```bash
    npm install
  ```
4. **Install Expo CLi globally.**
  ```bash
    npm i -g expo
  ```
5. **Install Expo CLi to project only.**
  ```bash
    npm i expo
  ```
6. **Start the server for web**
  ```bash
    npm run web
  ```
7. **Start the server using expo.**
  ```bash
    expo start
  ```
8. **Building for different architectures**
   ```bash
   npx expo prebuild
   ```
   This generates and android folder
   Navigate to the android/gradle-properties file and update the different architectures listed to your preference, defaults to a universal apk containing all 4 architectures.


## Star History

<a href="https://www.star-history.com/?repos=brianali-codes%2Ffrapp&type=date&legend=top-left">
 <picture>
   <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/chart?repos=brianali-codes/frapp&type=date&theme=dark&legend=top-left" />
   <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/chart?repos=brianali-codes/frapp&type=date&legend=top-left" />
   <img alt="Star History Chart" src="https://api.star-history.com/chart?repos=brianali-codes/frapp&type=date&legend=top-left" />
 </picture>
</a>



## License

This project contains the GPL-3.0 LICENCE
