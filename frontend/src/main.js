import { createChatWidget } from "./components/ChatWidget.js";

const app = document.querySelector("#app");
app.append(createChatWidget());
