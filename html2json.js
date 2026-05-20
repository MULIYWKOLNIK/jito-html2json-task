// CONSTANTS & CONFIGURATION
const TOKEN_TYPES = {
  OPEN_TAG: 'OPEN_TAG',
  CLOSE_TAG: 'CLOSE_TAG',
  SELF_CLOSING_TAG: 'SELF_CLOSING_TAG',
  TEXT: 'TEXT',
};

const STATES = {
  TEXT: 'TEXT',
  TAG_OPEN: 'TAG_OPEN',
  TAG_NAME: 'TAG_NAME',
  CLOSING_TAG: 'CLOSING_TAG',
  BEFORE_ATTRIBUTE: 'BEFORE_ATTRIBUTE',
  ATTRIBUTE_NAME: 'ATTRIBUTE_NAME',
  BEFORE_ATTRIBUTE_VALUE: 'BEFORE_ATTRIBUTE_VALUE',
  ATTRIBUTE_VALUE_DOUBLE_QUOTED: 'ATTRIBUTE_VALUE_DOUBLE_QUOTED',
  ATTRIBUTE_VALUE_SINGLE_QUOTED: 'ATTRIBUTE_VALUE_SINGLE_QUOTED',
  ATTRIBUTE_VALUE_UNQUOTED: 'ATTRIBUTE_VALUE_UNQUOTED', // Новий безпечний стан
  SELF_CLOSING: 'SELF_CLOSING',
  IGNORE_UNTIL_CLOSE: 'IGNORE_UNTIL_CLOSE'
};

const VOID_ELEMENTS = new Set([
  'area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input',
  'link', 'meta', 'param', 'source', 'track', 'wbr'
]);

// TOKENIZER  IMPLEMENTATION WITH STALL PROTECTION
function tokenize(html) {
  const tokens = [];
  let pos = 0;
  let state = STATES.TEXT;

  let buffer = '';
  let currentTagName = '';
  let currentAttributes = {};
  let currentAttributeName = '';

  function peek(offset = 0) {
    return html[pos + offset];
  }

  function consume() {
    return html[pos++];
  }

  function emitTextToken() {
    if (buffer.length > 0) {
      if (buffer.trim().length > 0) {
        tokens.push({
          type: TOKEN_TYPES.TEXT,
          content: buffer,
        });
      }
      buffer = '';
    }
  }

  function resetTagContext() {
    currentTagName = '';
    currentAttributes = {};
    currentAttributeName = '';
  }

  function isWhitespace(char) {
    return /\s/.test(char);
  }

  while (pos < html.length) {
    // DEFENSIVE ENGINEERING
    const startPos = pos;
    const startState = state;

    switch (state) {
      case STATES.TEXT: {
        const char = peek();
        if (char === '<') {
          emitTextToken();
          consume();
          state = STATES.TAG_OPEN;
          break;
        }
        buffer += consume();
        break;
      }

      case STATES.TAG_OPEN: {
        const char = peek();
        resetTagContext();

        if (char === '!' || char === '?') {
          consume();
          state = STATES.IGNORE_UNTIL_CLOSE;
          break;
        }

        if (char === '/') {
          consume();
          buffer = '';
          state = STATES.CLOSING_TAG;
          break;
        }

        buffer = '';
        state = STATES.TAG_NAME;
        break;
      }

      case STATES.IGNORE_UNTIL_CLOSE: {
        if (consume() === '>') {
          state = STATES.TEXT;
        }
        break;
      }

      case STATES.TAG_NAME: {
        const char = peek();

        if (isWhitespace(char)) {
          currentTagName = buffer.toLowerCase();
          buffer = '';
          consume();
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }

        if (char === '>') {
          currentTagName = buffer.toLowerCase();
          consume();

          const isVoid = VOID_ELEMENTS.has(currentTagName);
          tokens.push({
            type: isVoid ? TOKEN_TYPES.SELF_CLOSING_TAG : TOKEN_TYPES.OPEN_TAG,
            tagName: currentTagName,
            attributes: currentAttributes,
          });

          buffer = '';
          state = STATES.TEXT;
          break;
        }

        if (char === '/' && peek(1) === '>') {
          currentTagName = buffer.toLowerCase();
          consume();
          state = STATES.SELF_CLOSING;
          break;
        }

        buffer += consume();
        break;
      }

      case STATES.BEFORE_ATTRIBUTE: {
        const char = peek();

        if (isWhitespace(char)) {
          consume();
          break;
        }

        if (char === '>') {
          consume();
          const isVoid = VOID_ELEMENTS.has(currentTagName);
          tokens.push({
            type: isVoid ? TOKEN_TYPES.SELF_CLOSING_TAG : TOKEN_TYPES.OPEN_TAG,
            tagName: currentTagName,
            attributes: currentAttributes,
          });
          state = STATES.TEXT;
          break;
        }

        if (char === '/' && peek(1) === '>') {
          consume();
          state = STATES.SELF_CLOSING;
          break;
        }

        buffer = '';
        state = STATES.ATTRIBUTE_NAME;
        break;
      }

      case STATES.ATTRIBUTE_NAME: {
        const char = peek();

        if (char === '=') {
          currentAttributeName = buffer;
          buffer = '';
          consume();
          state = STATES.BEFORE_ATTRIBUTE_VALUE;
          break;
        }

        if (isWhitespace(char) || char === '>' || (char === '/' && peek(1) === '>')) {
          if (buffer.length > 0) {
            currentAttributes[buffer] = true;
          }
          buffer = '';
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }

        buffer += consume();
        break;
      }

      case STATES.BEFORE_ATTRIBUTE_VALUE: {
        const char = peek();

        if (isWhitespace(char)) {
          consume();
          break;
        }

        if (char === '"') {
          buffer = '';
          consume();
          state = STATES.ATTRIBUTE_VALUE_DOUBLE_QUOTED;
          break;
        }

        if (char === "'") {
          buffer = '';
          consume();
          state = STATES.ATTRIBUTE_VALUE_SINGLE_QUOTED;
          break;
        }

        buffer = '';
        state = STATES.ATTRIBUTE_VALUE_UNQUOTED;
        break;
      }

      case STATES.ATTRIBUTE_VALUE_DOUBLE_QUOTED: {
        const char = peek();
        if (char === '"') {
          currentAttributes[currentAttributeName] = buffer;
          buffer = '';
          currentAttributeName = '';
          consume();
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }
        buffer += consume();
        break;
      }

      case STATES.ATTRIBUTE_VALUE_SINGLE_QUOTED: {
        const char = peek();
        if (char === "'") {
          currentAttributes[currentAttributeName] = buffer;
          buffer = '';
          currentAttributeName = '';
          consume();
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }
        buffer += consume();
        break;
      }

      case STATES.ATTRIBUTE_VALUE_UNQUOTED: {
        const char = peek();

        if (isWhitespace(char)) {
          currentAttributes[currentAttributeName] = buffer;
          buffer = '';
          currentAttributeName = '';
          consume();
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }

        if (char === '>') {
          currentAttributes[currentAttributeName] = buffer;
          buffer = '';
          currentAttributeName = '';
          // Не споживаємо ">", залишаємо для стану BEFORE_ATTRIBUTE
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }

        if (char === '/' && peek(1) === '>') {
          currentAttributes[currentAttributeName] = buffer;
          buffer = '';
          currentAttributeName = '';
          state = STATES.BEFORE_ATTRIBUTE;
          break;
        }

        buffer += consume();
        break;
      }

      case STATES.SELF_CLOSING: {
        const char = peek();
        if (char !== '>') {
          consume();
          break;
        }
        consume();
        tokens.push({
          type: TOKEN_TYPES.SELF_CLOSING_TAG,
          tagName: currentTagName,
          attributes: currentAttributes,
        });
        state = STATES.TEXT;
        break;
      }

      case STATES.CLOSING_TAG: {
        const char = peek();
        if (char === '>') {
          consume();
          tokens.push({
            type: TOKEN_TYPES.CLOSE_TAG,
            tagName: buffer.toLowerCase().trim(),
          });
          buffer = '';
          state = STATES.TEXT;
          break;
        }
        buffer += consume();
        break;
      }

      default:
        consume();
    }

    // DEFENSIVE ENGINEERING
    if (pos === startPos && state === startState) {
      throw new Error(`Tokenizer stalled in state "${state}" at position ${pos}`);
    }
  }

  if (state === STATES.TEXT) {
    emitTextToken();
  }

  return tokens;
}

// PARSER IMPLEMENTATION (STACK-BASED)
function parse(tokens) {
  const errors = [];
  const root = {
    type: 'root',
    children: [],
  };
  const stack = [root];

  function getCurrentParent() {
    return stack[stack.length - 1];
  }

  function appendToCurrentParent(node) {
    getCurrentParent().children.push(node);
  }

  function createElementNode(token) {
    return {
      type: 'element',
      tagName: token.tagName,
      attributes: token.attributes || {},
      children: [],
    };
  }

  for (const token of tokens) {
    switch (token.type) {
      case TOKEN_TYPES.OPEN_TAG: {
        const elementNode = createElementNode(token);
        appendToCurrentParent(elementNode);
        stack.push(elementNode);
        break;
      }

      case TOKEN_TYPES.SELF_CLOSING_TAG: {
        const elementNode = createElementNode(token);
        appendToCurrentParent(elementNode);
        break;
      }

      case TOKEN_TYPES.TEXT: {
        if (token.content.length === 0) break;
        appendToCurrentParent({
          type: 'text',
          content: token.content,
        });
        break;
      }

      case TOKEN_TYPES.CLOSE_TAG: {
        if (stack.length === 1) {
          errors.push({
            type: 'UNEXPECTED_CLOSE_TAG',
            message: `Unexpected closing tag: </${token.tagName}>`,
          });
          break;
        }

        let matchIndex = -1;
        for (let i = stack.length - 1; i >= 1; i--) {
          if (stack[i].tagName === token.tagName) {
            matchIndex = i;
            break;
          }
        }

        if (matchIndex === -1) {
          errors.push({
            type: 'MISMATCHED_TAG',
            message: `Ignored unmatched closing tag: </${token.tagName}>`,
          });
          break;
        }

        while (stack.length - 1 > matchIndex) {
          const unclosedNode = stack.pop();
          errors.push({
            type: 'UNCLOSED_TAG',
            message: `Tag <${unclosedNode.tagName}> was auto-closed`,
          });
        }

        stack.pop();
        break;
      }
    }
  }

  while (stack.length > 1) {
    const unclosedNode = stack.pop();
    errors.push({
      type: 'UNCLOSED_TAG',
      message: `Tag <${unclosedNode.tagName}> left unclosed at EOF`,
    });
  }

  return { ast: root, errors };
}

// CORE CONVERSION FUNCTION MAIN ENTRY POINT
function html2json(htmlText) {
  try {
    const tokens = tokenize(htmlText);
    const result = parse(tokens);

    return {
      success: result.errors.length === 0,
      errorsCount: result.errors.length,
      errors: result.errors,
      data: result.ast
    };
  } catch (e) {
    return {
      success: false,
      criticalError: e.message,
      data: { type: "root", children: [] }
    };
  }
}

function convertHtml2JsonAndSet() {
  const htmlTextAreaValue = document.getElementById("html").value;
  const jsonObj = html2json(htmlTextAreaValue);
  const jsonArea = document.getElementById("json");
  jsonArea.textContent = JSON.stringify(jsonObj, null, 2);
}

function showExample1() {
  const htmlExample = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport">
    <title>Sample HTML</title>
    <link rel="stylesheet" href="styles.css">
</head>
<body>
    <header>
        <h1>Welcome to My Website</h1>
    </header>
    <nav>
        <ul>
            <li><a href="#home">Home</a></li>
            <li><a href="#about">About</a></li>
            <li><a href="#contact">Contact</a></li>
        </ul>
    </nav>
    <main>
        <section id="home">
            <h2>Home Section</h2>
            <p>This is the home section of the webpage.</p>
        </section>
        <section id="about">
            <h2>About Section</h2>
            <p>This is the about section of the webpage.</p>
        </section>
    </main>
    <footer>
        <p>&copy; 2024 My Website</p>
    </footer>
    <script src="script.js"></script>
</body>
</html>`;

  document.getElementById("html").value = htmlExample;
  convertHtml2JsonAndSet();
}

function showExample2() {
  const htmlExample = `<div>
<p>Hello world!</p>
  <button>Click me!</button>
  <textarea>Some very very long string.</textarea>
</div>`;

  document.getElementById("html").value = htmlExample;
  convertHtml2JsonAndSet();
}