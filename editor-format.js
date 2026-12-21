// Keep block widgets outside inline formatting inherited from a text selection.
export function normalizeEditorBlocks(root) {
  for (const node of root.querySelectorAll('.editor-card,.educational-article,.learning-activity,a.editor-link')) {
    const inline = node.parentElement?.closest('u,b,strong,i,em,a,span');
    if (!inline || !root.contains(inline)) continue;
    let outer = inline;
    while (outer.parentElement !== root && outer.parentElement?.matches('u,b,strong,i,em,a,span,p')) outer = outer.parentElement;
    if (!outer.parentNode || !outer.contains(node)) continue;
    const range = root.ownerDocument.createRange();
    range.setStartAfter(node);
    range.setEndAfter(outer);
    const tail = range.extractContents();
    node.remove();
    outer.after(node, tail);
    if (!outer.textContent.trim() && !outer.querySelector('img,br,hr,input,button')) outer.remove();
  }
  return root;
}

export function insertEditorBlock(editor, range, node) {
  if (!range || !editor.contains(range.commonAncestorContainer)) { editor.append(node); return; }
  let top = range.startContainer;
  if (top === editor) { range.insertNode(node); return; }
  while (top.parentNode && top.parentNode !== editor) top = top.parentNode;
  if (top.parentNode === editor) top.after(node);
  else editor.append(node);
}
