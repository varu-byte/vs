const { useState, useEffect, useRef } = React;

function App() {
    const [markdown, setMarkdown] = useState(
        `# Abstract

This document demonstrates the **High-Performance Math Editor**. It features real-time compilation of Markdown and mathematical equations using $\\KaTeX$.

## 1. Introduction

The objective is to provide a seamless writing experience. Mathematics is written natively.

### 1.1 Inline Mathematics
The energy-mass equivalence formula, $E=mc^2$, is elegantly rendered inline. The area of a circle is $\\pi r^2$.

### 1.2 Block Mathematics
For more complex equations, you can use block formatting. Consider the summation formula:

$$
\\sum_{i=0}^n i^2 = \\frac{(n^2+n)(2n+1)}{6}
$$

Or the quadratic formula:

$$
x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}
$$

## 2. Standard Markdown

You can also use standard markdown elements:

- **Bold** and *Italics*
- [Links](https://katex.org)
- Code blocks

\`\`\`python
def calculate_energy(mass: float) -> float:
    # E = mc^2
    c = 299792458
    return mass * (c ** 2)
\`\`\`

> "Mathematics is the language with which God has written the universe." - Galileo Galilei
`
    );
    const [html, setHtml] = useState('');
    const editorRef = useRef(null);
    const [isExporting, setIsExporting] = useState(false);

    useEffect(() => {
        let mathTokens = [];

        // Pre-process and extract block math ($$ ... $$)
        let preprocessed = markdown.replace(/\$\$([\s\S]+?)\$\$/g, (match, mathContent) => {
            mathTokens.push({ type: 'block', text: mathContent });
            return `@@MATH_BLOCK_${mathTokens.length - 1}@@`;
        });

        // Pre-process and extract inline math ($ ... $)
        preprocessed = preprocessed.replace(/\$([^\n$]+?)\$/g, (match, mathContent) => {
            mathTokens.push({ type: 'inline', text: mathContent });
            return `@@MATH_INLINE_${mathTokens.length - 1}@@`;
        });

        // Parse with marked
        let parsedHtml = marked.parse(preprocessed, { breaks: true, gfm: true });

        // Restore math via KaTeX
        mathTokens.forEach((token, index) => {
            try {
                const rendered = katex.renderToString(token.text, {
                    displayMode: token.type === 'block',
                    throwOnError: false,
                    strict: false
                });

                // For block math, marked might wrap the token in <p> tags
                if (token.type === 'block') {
                    parsedHtml = parsedHtml.replace(`<p>@@MATH_BLOCK_${index}@@</p>`, rendered);
                    parsedHtml = parsedHtml.replace(`@@MATH_BLOCK_${index}@@`, rendered);
                } else {
                    parsedHtml = parsedHtml.replace(`@@MATH_INLINE_${index}@@`, rendered);
                }
            } catch (e) {
                console.error("KaTeX Error:", e);
                const errorSpan = `<span style="color:red">[Math Error: ${e.message}]</span>`;
                parsedHtml = parsedHtml.replace(
                    token.type === 'block' ? `@@MATH_BLOCK_${index}@@` : `@@MATH_INLINE_${index}@@`,
                    errorSpan
                );
            }
        });

        setHtml(parsedHtml);
    }, [markdown]);

    // Initialize Monaco Editor
    useEffect(() => {
        window.require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.41.0/min/vs' } });
        window.require(['vs/editor/editor.main'], function () {
            const editor = window.monaco.editor.create(document.getElementById('monaco-container'), {
                value: markdown,
                language: 'markdown',
                theme: 'vs-dark',
                automaticLayout: true,
                wordWrap: 'on',
                minimap: { enabled: false },
                fontSize: 15,
                fontFamily: 'Consolas, "Courier New", monospace',
                padding: { top: 20 },
                lineNumbers: 'on',
                scrollBeyondLastLine: false,
                renderLineHighlight: 'all',
            });

            editor.onDidChangeModelContent(() => {
                setMarkdown(editor.getValue());
            });

            editorRef.current = editor;
        });

        return () => {
            if (editorRef.current) {
                editorRef.current.dispose();
            }
        };
    }, []);

    const exportToPDF = () => {
        setIsExporting(true);
        const element = document.getElementById('preview-content');

        // Hide scrollbars temporarily for perfect PDF rendering
        const contentContainer = document.querySelector('.custom-scrollbar');
        const oldOverflow = contentContainer.style.overflow;
        contentContainer.style.overflow = 'visible';

        // Fix layout temporarily to avoid clipping issues during export
        const mainArea = document.querySelector('main');
        const oldMainDisplay = mainArea.style.display;
        mainArea.style.display = 'block';

        // Configure html2pdf
        const opt = {
            margin: 15, // 15mm margin
            filename: 'document.pdf',
            image: { type: 'jpeg', quality: 1 },
            html2canvas: { scale: 3, useCORS: true, logging: false, scrollY: 0 },
            jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        // Give KaTeX ample time to completely render the DOM before capturing
        setTimeout(() => {
            html2pdf().set(opt).from(element).save().then(() => {
                setIsExporting(false);
                contentContainer.style.overflow = oldOverflow;
                mainArea.style.display = oldMainDisplay;
            });
        }, 1500); // Wait 1.5s
    };

    const printPDF = () => {
        // Create an invisible iframe
        const iframe = document.createElement('iframe');
        iframe.style.position = 'fixed';
        iframe.style.right = '0';
        iframe.style.bottom = '0';
        iframe.style.width = '0';
        iframe.style.height = '0';
        iframe.style.border = '0';
        document.body.appendChild(iframe);

        const iframeDoc = iframe.contentWindow.document;

        // Get the rendered HTML content
        const printContent = document.getElementById('preview-content').innerHTML;

        // Write to the iframe document
        iframeDoc.open();
        iframeDoc.write(`
            <!DOCTYPE html>
            <html>
            <head>
                <title>Print Document</title>
                <!-- Include fonts and tailwind typography similar to main window -->
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
                <!-- Include KaTeX CSS directly -->
                <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.8/dist/katex.min.css">
                <style>
                    /* Base typography */
                    body {
                        font-family: 'Inter', sans-serif;
                        line-height: 1.6;
                        color: #1e293b;
                    }
                    /* Mimic Prose styling minimally for print */
                    h1, h2, h3, h4 { font-weight: 600; color: #0f172a; margin-top: 2em; margin-bottom: 1em; }
                    p { margin-top: 1.25em; margin-bottom: 1.25em; }
                    a { color: #4f46e5; text-decoration: none; }
                    strong { font-weight: 600; color: #0f172a; }
                    code { color: #4f46e5; background: #eef2ff; padding: 0.2em 0.4em; border-radius: 4px; font-family: monospace; }
                    pre { background: #1e1e1e; color: #fff; padding: 1em; border-radius: 8px; overflow-x: auto; }
                    pre code { color: inherit; background: transparent; padding: 0; border-radius: 0; }
                    blockquote { border-left: 4px solid #6366f1; color: #475569; font-style: italic; background: #f8fafc; padding: 0.75em 1.25em; margin: 1.5em 0; }
                    
                    /* Requested Print Media Rules */
                    @media print {
                        body { 
                            font-size: 12pt; 
                            padding: 20px; 
                        }
                        .katex-display { 
                            page-break-inside: avoid; 
                            margin: 20px 0;
                            zoom: 1.1; /* Slightly scale up equations for clarity */
                        }
                        h1, h2 { 
                            color: black; 
                            border-bottom: 1px solid #ccc; 
                            padding-bottom: 0.3em;
                        }
                    }
                </style>
            </head>
            <body>
                <div class="prose">
                    \${printContent}
                </div>
            </body>
            </html>
        `);
        iframeDoc.close();

        // Wait for CSS and fonts to load, and KaTeX to render fully inside the iframe
        setTimeout(() => {
            iframe.contentWindow.focus();
            iframe.contentWindow.print();

            // Clean up the iframe after printing dialog closes
            setTimeout(() => {
                document.body.removeChild(iframe);
            }, 1000);
        }, 1200); // 1.2s delay for perfect render
    };

    return (
        <div className="flex flex-col h-screen bg-gray-900 text-gray-100 overflow-hidden font-sans">
            {/* Header Area */}
            <header className="flex justify-between items-center px-6 py-4 bg-[#141414] border-b border-gray-800 shadow-xl z-20">
                <div className="flex items-center gap-3">
                    <div className="bg-gradient-to-br from-indigo-500 to-purple-600 p-2 rounded-xl text-white shadow-lg shadow-indigo-500/20">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"></path></svg>
                    </div>
                    <div>
                        <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                            TypeFace <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Math</span>
                        </h1>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <button
                        onClick={printPDF}
                        className="flex items-center gap-2 px-4 py-2 rounded-lg font-semibold text-sm transition-all text-white bg-[#2d2d2d] hover:bg-[#3d3d3d] border border-gray-700 shadow-sm"
                    >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"></path></svg>
                        Print PDF
                    </button>
                    <button
                        onClick={exportToPDF}
                        disabled={isExporting}
                        className={`flex items-center gap-2 px-5 py-2.5 rounded-lg font-semibold text-sm transition-all shadow-lg
                            ${isExporting
                                ? 'bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700'
                                : 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-indigo-600/20 hover:shadow-indigo-500/40 hover:-translate-y-0.5 border border-indigo-500/50'
                            }`}
                    >
                        {isExporting ? (
                            <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-gray-400" fill="none" viewBox="0 0 24 24">
                                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                            </svg>
                        ) : (
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"></path></svg>
                        )}
                        {isExporting ? 'Generating PDF...' : 'Export (html2pdf)'}
                    </button>
                </div>
            </header>

            {/* Main Area */}
            <main className="flex flex-1 overflow-hidden">
                {/* Left Pane: Editor */}
                <div className="w-1/2 h-full flex flex-col border-r border-gray-800 bg-[#1e1e1e] relative z-10 shadow-[5px_0_15px_-5px_rgba(0,0,0,0.5)]">
                    <div className="flex items-center justify-between px-5 py-2.5 bg-[#1a1a1a] border-b border-[#2d2d2d]">
                        <span className="text-xs font-semibold tracking-widest text-[#8a8a8a] uppercase flex items-center gap-2">
                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"></path></svg>
                            Monaco Editor
                        </span>
                    </div>
                    {/* Monaco Container */}
                    <div id="monaco-container" className="flex-1 w-full relative"></div>
                </div>

                {/* Right Pane: Live Preview */}
                {/* Notice the background uses a subtle pattern texture for a premium look */}
                <div className="w-1/2 h-full flex flex-col bg-slate-100 relative">
                    <div className="flex items-center justify-between px-5 py-2.5 bg-white border-b border-slate-200 shadow-sm z-10">
                        <span className="text-xs font-semibold tracking-widest text-slate-500 uppercase flex items-center gap-2">
                            <svg className="w-4 h-4 text-indigo-500" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"></path><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"></path></svg>
                            Live Preview
                        </span>
                    </div>
                    {/* Preview Content Area */}
                    <div className="flex-1 overflow-y-auto p-4 sm:p-8 custom-scrollbar relative bg-slate-50/50">
                        <div
                            id="preview-content"
                            className="bg-white rounded-xl shadow-[0_8px_30px_rgb(0,0,0,0.04)] ring-1 ring-slate-900/5 px-8 pt-10 pb-16 mx-auto w-full max-w-[850px] min-h-[10in] transition-all"
                        >
                            <article
                                /* The typography classes provide optimal line-heights, max-widths, and academic styling. */
                                className="prose prose-slate max-w-none 
                                    prose-headings:font-semibold prose-headings:text-slate-900 prose-headings:tracking-tight
                                    prose-p:leading-relaxed prose-p:text-slate-700
                                    prose-a:text-indigo-600 prose-a:font-medium prose-a:no-underline hover:prose-a:underline
                                    prose-strong:text-slate-900 prose-strong:font-semibold
                                    prose-code:text-indigo-600 prose-code:bg-indigo-50 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded-md prose-code:font-medium prose-code:before:content-none prose-code:after:content-none
                                    prose-pre:bg-[#1e1e1e] prose-pre:border prose-pre:border-slate-800 prose-pre:shadow-sm"
                                dangerouslySetInnerHTML={{ __html: html }}
                            />
                        </div>
                    </div>
                </div>
            </main>
        </div>
    );
}

const root = ReactDOM.createRoot(document.getElementById('root'));
root.render(<App />);
