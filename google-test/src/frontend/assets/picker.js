// Runs in the browser: opens the Google Picker and sends the chosen file to /check.

const config = JSON.parse(document.getElementById("picker-config").textContent);
const statusLine = document.getElementById("status");

document.getElementById("open-picker").addEventListener("click", () => {
  statusLine.textContent = "Loading the Picker…";
  gapi.load("picker", { callback: showPicker });
});

function showPicker() {
  statusLine.textContent = "";
  const picker = new google.picker.PickerBuilder()
    .addView(new google.picker.DocsView(google.picker.ViewId.DOCUMENTS))
    .setOAuthToken(config.accessToken)
    .setDeveloperKey(config.apiKey)
    .setAppId(config.appId)
    .setCallback(onPickerAction)
    .build();
  picker.setVisible(true);
}

function onPickerAction(data) {
  if (data.action !== google.picker.Action.PICKED) return;

  const fileId = data.docs[0].id;
  statusLine.textContent = "Running checks…";
  window.location.assign(`/check?fileId=${encodeURIComponent(fileId)}`);
}
