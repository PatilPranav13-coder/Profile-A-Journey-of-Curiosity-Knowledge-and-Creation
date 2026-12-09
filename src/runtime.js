export function shouldRunRenderLoop({ started, rendererReady, documentHidden, panelOpen }) {
  return started === true &&
    rendererReady === true &&
    documentHidden !== true &&
    panelOpen !== true;
}
