HTML to JSON Parser

A simplified HTML-to-JSON parser implemented in pure JavaScript without using DOM parsing libraries such as DOMParser, jsdom, or cheerio.

The project was designed as a lightweight parsing engine focused on:

predictable architecture
explicit state management
parser resilience
graceful error recovery
maintainable tokenizer/parser separation

The implementation converts an HTML string into a structured JSON Abstract Syntax Tree (AST) using a custom tokenizer and a stack-based parser.

Features
Supported Syntax
Opening tags
<div>
Closing tags
</div>
Nested elements
<div><span>Hello</span></div>
Text nodes
Hello world
Quoted attributes
<div class="box" id='main'>
Boolean attributes
<input disabled>
Self-closing tags
<img src="logo.png" />
<br/>
Multiple top-level nodes through a synthetic root node
Example
Input
<div class="container">
  <p>Hello</p>
  <input disabled />
</div>
Output
{
  "type": "root",
  "children": [
    {
      "type": "element",
      "tagName": "div",
      "attributes": {
        "class": "container"
      },
      "children": [
        {
          "type": "element",
          "tagName": "p",
          "attributes": {},
          "children": [
            {
              "type": "text",
              "content": "Hello"
            }
          ]
        },
        {
          "type": "element",
          "tagName": "input",
          "attributes": {
            "disabled": true
          },
          "children": []
        }
      ]
    }
  ]
}
Architecture Overview

The implementation follows a classic two-stage parsing architecture:

HTML String
    ↓
Tokenizer (Lexer)
    ↓
Tokens
    ↓
Stack-Based Parser
    ↓
AST / JSON Tree

This separation keeps syntax analysis independent from structural tree construction.

Tokenizer (Lexer)

The tokenizer is implemented as a deterministic finite state machine (FSM).

Its responsibility is to scan the raw HTML string character-by-character and emit structured tokens.

The tokenizer does not understand hierarchy or nesting.

Core Responsibilities
Character scanning using a shared cursor (pos)
State transitions
Token emission
Attribute parsing
Self-closing tag detection
EOF validation
Defensive infinite-loop protection
Token Types
Token Type	Description
OPEN_TAG	Opening HTML tag
CLOSE_TAG	Closing HTML tag
SELF_CLOSING_TAG	Self-closing element
TEXT	Raw text content
Tokenizer States
State	Responsibility
TEXT	Accumulate plain text
TAG_OPEN	Determine tag type
TAG_NAME	Read opening tag name
CLOSING_TAG	Read closing tag name
BEFORE_ATTRIBUTE	Skip spaces between attributes
ATTRIBUTE_NAME	Read attribute name
BEFORE_ATTRIBUTE_VALUE	Determine value type
ATTRIBUTE_VALUE_DOUBLE_QUOTED	Parse double-quoted value
ATTRIBUTE_VALUE_SINGLE_QUOTED	Parse single-quoted value
ATTRIBUTE_VALUE_UNQUOTED	Parse unquoted attribute value
SELF_CLOSING	Validate />
Parser

The parser consumes the token array and constructs the final JSON AST.

It uses a stack-based hierarchy algorithm.

Synthetic Root Node

The parser initializes a synthetic root node:

{
  "type": "root",
  "children": []
}

This simplifies:

multiple top-level elements
stack management
tree construction
EOF validation
Stack-Based Parsing

The parser maintains the invariant:

stack top = current parent node
OPEN_TAG
Create element node
Attach to current parent
Push onto stack
CLOSE_TAG
Compare against current stack top
Pop if matched
Recover gracefully if mismatched
SELF_CLOSING_TAG
Create node
Attach to current parent
Do not push onto stack
TEXT
Create text node
Attach to current parent
Error Handling Strategy

The parser is intentionally resilient.

The project requirement specified:

"The code MUST NOT crash"

To satisfy this, the parser never throws fatal parsing exceptions during structural recovery.

Instead, it collects structured parser errors and continues processing.

Return Shape
{
  "ast": {},
  "errors": []
}
Edge Cases Handled
Stack Unwind Recovery

Malformed HTML:

<div><span></div>

Recovery strategy:

Detect mismatch
Pop unmatched nodes
Record errors
Continue parsing

Example recorded errors:

[
  {
    "type": "UNCLOSED_TAG",
    "tagName": "span"
  }
]

This prevents parser termination while still preserving diagnostics.

Unexpected Closing Tags

Example:

</div>

Behavior:

Error is recorded
Parser continues safely
EOF Validation

Example:

<div><span>

Behavior:

Remaining stack nodes are treated as unclosed
Errors are collected
AST remains valid
Loop Stall Protection

The tokenizer protects against accidental infinite loops by validating forward cursor progress during each iteration.

This guarantees that every tokenizer cycle either:

consumes input
changes state safely
or throws a controlled error
Attributes Without Spacing

Example:

<div class="box"id="main">

Handled correctly through the BEFORE_ATTRIBUTE state without requiring whitespace delimiters.

Slash Characters Inside Attribute Values

Example:

<a href="https://jito.dev/">

Safe because slashes inside quoted attribute states are treated as plain content and never interpreted as self-closing syntax.

Unquoted Attribute Values

Example:

<input value=test>

Handled through a dedicated ATTRIBUTE_VALUE_UNQUOTED state.

This prevents ambiguous parsing and accidental self-closing transitions.

Design Decisions
Explicit State Machine

The tokenizer uses semantic parser states instead of nested booleans.

Preferred:

TEXT
ATTRIBUTE_NAME
ATTRIBUTE_VALUE_DOUBLE_QUOTED

Avoided:

isInTag
isClosingTag
isReadingAttribute

This keeps parser logic predictable and debuggable.

Cursor Discipline

The tokenizer uses two isolated primitives:

peek()
consume()

Only these functions may access cursor movement directly.

This significantly reduces off-by-one and desynchronization bugs.

Immutable Tokens

The parser never mutates tokens.

Tokenizer output is treated as immutable syntax data.

This preserves clear separation of responsibilities between stages.

Explicit Trade-offs & Limitations

This implementation intentionally does not attempt to fully replicate browser-grade HTML parsing behavior.

The goal was to build a robust simplified parser with clean architecture rather than a complete HTML5-compliant engine.

Not Supported
HTML Comments
<!-- comment -->
Doctype Parsing
<!DOCTYPE html>
Script / Style Special Parsing Rules

The parser does not implement raw-text element handling.

Example:

<script>
  if (a < b) {}
</script>
Entity Decoding

HTML entities are preserved as raw text.

Example:

&amp;

is not decoded into:

&
Full HTML5 Error Recovery Semantics

The parser implements simplified recovery logic rather than browser-accurate parsing behavior.

Examples not implemented:

implicit tag closing
malformed nesting correction
namespace parsing
Unquoted Attribute Edge Semantics

The parser supports basic unquoted values but does not implement the full HTML specification for all edge characters and escape rules.

Complexity
Time Complexity
Stage	Complexity
Tokenization	O(n)
Parsing	O(n)
Space Complexity
Structure	Complexity
Tokens	O(n)
AST	O(n)
Stack	O(depth)
Project Structure
project/
├── html2json.js
├── README.md
Public Interface
html2json(htmlText)
Input
const html = '<div>Hello</div>';
Output
{
  ast: { ... },
  errors: []
}
Engineering Focus

This project prioritizes:

clarity over cleverness
explicit state transitions
predictable control flow
graceful recovery
defensive parsing
maintainable architecture

The implementation was intentionally designed to be easy to review, debug, and extend incrementally.