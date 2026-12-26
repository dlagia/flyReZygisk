/* https://github.com/tiann/KernelSU/tree/main/js / https://www.npmjs.com/package/kernelsu */
import { getDevelopmentExecResponse } from "./development_kit.js";

let callbackCounter = 0;
function getUniqueCallbackName(prefix) {
  return `${prefix}_callback_${Date.now()}_${callbackCounter++}`;
}

export function exec(command, options) {
  if (typeof ksu === "undefined") {
    /* INFO: Assume this is a computer for ReZygisk testing */

    return Promise.resolve(getDevelopmentExecResponse(command));
  }

  if (typeof options === "undefined") {
    options = {};
  }

  return new Promise((resolve, reject) => {
    // Generate a unique callback function name
    const callbackFuncName = getUniqueCallbackName("exec");
    let settled = false;

    function cleanup(successName) {
      delete window[successName];
    }

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup(callbackFuncName);
      resolve({ errno: 124, stdout: "", stderr: "exec timeout" });
    }, 10000);

    // Define the success callback function
    window[callbackFuncName] = (errno, stdout, stderr) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve({ errno, stdout, stderr });
      cleanup(callbackFuncName);
    };

    try {
      ksu.exec(command, JSON.stringify(options), callbackFuncName);
    } catch (error) {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        reject(error);
      }
      cleanup(callbackFuncName);
    }
  });
}

function Stdio() {
  this.listeners = {};
}

Stdio.prototype.on = function (event, listener) {
  if (!this.listeners[event]) {
    this.listeners[event] = [];
  }
  this.listeners[event].push(listener);
};

Stdio.prototype.emit = function (event, ...args) {
  if (this.listeners[event]) {
    this.listeners[event].forEach((listener) => listener(...args));
  }
};

function ChildProcess() {
  this.listeners = {};
  this.stdin = new Stdio();
  this.stdout = new Stdio();
  this.stderr = new Stdio();
}

ChildProcess.prototype.on = function (event, listener) {
  if (!this.listeners[event]) {
    this.listeners[event] = [];
  }
  this.listeners[event].push(listener);
};

ChildProcess.prototype.emit = function (event, ...args) {
  if (this.listeners[event]) {
    this.listeners[event].forEach((listener) => listener(...args));
  }
};

export function spawn(command, args, options) {
  /* INFO: Assume this is a computer for ReZygisk testing */
  if (typeof ksu === "undefined") return new ChildProcess();

  if (typeof args === "undefined") {
    args = [];
  } else if (!(args instanceof Array)) {
    // allow for (command, options) signature
    options = args;
    args = [];
  }

  if (typeof options === "undefined") {
    options = {};
  }

  const child = new ChildProcess();
  const childCallbackName = getUniqueCallbackName("spawn");
  window[childCallbackName] = child;

  function cleanup(name) {
    delete window[name];
  }

  child.on("exit", code => {
    cleanup(childCallbackName);
  });
  child.on("error", () => {
    cleanup(childCallbackName);
  });

  try {
    ksu.spawn(
      command,
      JSON.stringify(args),
      JSON.stringify(options),
      childCallbackName
    );
  } catch (error) {
    child.emit("error", error);
    cleanup(childCallbackName);
  }
  return child;
}

export function fullScreen(isFullScreen) {
  /* INFO: Assume this is a computer for ReZygisk testing */
  if (typeof ksu === "undefined" || typeof ksu.fullScreen !== "function") return;

  try {
    ksu.fullScreen(isFullScreen);
  } catch {
    /* Ignore unsupported WebUI hosts */
  }
}

export function toast(message) {
  /* INFO: Assume this is a computer for ReZygisk testing */
  if (typeof ksu === "undefined") alert(message);
  else if (typeof ksu.toast === "function") ksu.toast(message);
}