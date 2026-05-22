class SimpleMarkdownParser {
    parse(markdown) {
        let html = markdown
            .replace(/^# (.*$)/gim, '<h1>$1</h1>')
            .replace(/^## (.*$)/gim, '<h2>$1</h2>')
            .replace(/^### (.*$)/gim, '<h3>$1</h3>')
            .replace(/^> (.*$)/gim, '<blockquote>$1</blockquote>')
            .replace(/\*\*(.*)\*\*/gim, '<b>$1</b>')
            .replace(/\*(.*)\*/gim, '<i>$1</i>')
            .replace(/`([^`]+)`/gim, '<code>$1</code>')
            .replace(/^\- (.*$)/gim, '<ul><li>$1</li></ul>')
            .split(/\n\n/).map(para => {
                if (!para.startsWith('<')) return `<p>${para}</p>`;
                return para;
            }).join('');
        html = html.replace(/<\/ul>\s*<ul>/g, '');
        return html;
    }
}

// ========================================
// Palette - Muted Cold Tones
// ========================================
const PAL = {
    bg: '#1C2028',
    blueGray: '#4A5568',
    teal: '#2D6A6A',
    tealMuted: '#3A7A7A',
    purple: '#6B5B7B',
    lavender: '#8A7A9A',
    slate: '#5A6A7A',
    mist: '#7A8A9A',
    fog: '#3A4555',
    text: '#B8C4D4',
    textDim: '#6A7585',
    textBright: '#D4DCE8',
};

// Node colors - muted, watercolor-like
const NODE_PAL = [
    PAL.teal,
    PAL.purple,
    PAL.slate,
    PAL.blueGray,
    PAL.tealMuted,
    PAL.lavender,
    PAL.mist,
    PAL.fog,
];

// ========================================
// Graph Engine - Watercolor Atmosphere
// ========================================
class GraphEngine {
    constructor(canvasId, data, onNodeClick) {
        this.canvas = document.getElementById(canvasId);
        this.ctx = this.canvas.getContext('2d');
        this.data = data;
        this.onNodeClick = onNodeClick;

        this.nodes = [];
        this.nodeMap = new Map();
        this.links = [];
        this.uiNodes = [];

        // Rain particles
        this.raindrops = [];
        this.rainCount = 80;

        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this._rafId = null;
        this.time = 0; // for breathing animation

        this.config = {
            baseSpeed: 0.18,
            uiSpeed: 0.1,
        };

        this.resize();
        window.addEventListener('resize', () => this.resize());
        this.initNodes();
        this.initLinks();
        this.initUINodes();
        this.initRain();
        this.animate();

        // 鼠标事件
        this.canvas.addEventListener('click', (e) => this.handleClick(e));
        this.canvas.addEventListener('mousemove', (e) => this.handleMouseMove(e));
        
        // 触摸事件支持
        this.canvas.addEventListener('touchstart', (e) => this.handleTouchStart(e));
        this.canvas.addEventListener('touchmove', (e) => this.handleTouchMove(e));
        this.canvas.addEventListener('touchend', (e) => this.handleTouchEnd(e));

        document.addEventListener('visibilitychange', () => {
            if (document.hidden) this.pause();
            else this.animate();
        });
    }

    pause() {
        if (this._rafId) { cancelAnimationFrame(this._rafId); this._rafId = null; }
    }

    resize() {
        this.width = window.innerWidth;
        this.height = window.innerHeight;
        this.canvas.width = this.width;
        this.canvas.height = this.height;
        this.uiNodes.forEach(ui => {
            if (ui.el) {
                const rect = ui.el.getBoundingClientRect();
                ui.w = rect.width;
                ui.h = rect.height;
            }
        });
    }

    initNodes() {
        this.nodes = this.data.map((item, index) => {
            return {
                ...item,
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                vx: (Math.random() - 0.5) * this.config.baseSpeed,
                vy: (Math.random() - 0.5) * this.config.baseSpeed,
                color: NODE_PAL[index % NODE_PAL.length],
                alpha: 1,
                hovered: false,
                _w: 0, _h: 0,
                breathOffset: Math.random() * Math.PI * 2,
            };
        });

        this.nodeMap.clear();
        this.nodes.forEach(n => this.nodeMap.set(n.id, n));
    }

    initLinks() {
        this.links = [];
        const seen = new Set();
        this.nodes.forEach(node => {
            if (!node.links || !Array.isArray(node.links)) return;
            node.links.forEach(targetId => {
                const key = [node.id, targetId].sort().join('-');
                if (seen.has(key)) return;
                seen.add(key);
                const target = this.nodeMap.get(targetId);
                if (target) this.links.push({ source: node, target });
            });
        });
    }

    initUINodes() {
        this.uiNodes = [
            {
                id: 'logo',
                el: document.getElementById('ui-logo'),
                w: 80, h: 36,
                x: 80, y: 80,
                vx: (Math.random() - 0.5) * this.config.uiSpeed,
                vy: (Math.random() - 0.5) * this.config.uiSpeed
            },
            {
                id: 'search',
                el: document.getElementById('ui-search'),
                w: 220, h: 36,
                x: this.width / 2, y: 80,
                vx: (Math.random() - 0.5) * this.config.uiSpeed,
                vy: (Math.random() - 0.5) * this.config.uiSpeed
            }
        ];
    }

    initRain() {
        this.raindrops = [];
        for (let i = 0; i < this.rainCount; i++) {
            this.raindrops.push({
                x: Math.random() * this.width,
                y: Math.random() * this.height,
                len: 8 + Math.random() * 18,
                speed: 1.5 + Math.random() * 2.5,
                alpha: 0.03 + Math.random() * 0.06,
            });
        }
    }

    update() {
        this.time += 0.008;

        // Nodes drift with gentle breathing
        this.nodes.forEach(node => {
            if (node.alpha < 0.1) return;
            node.x += node.vx;
            node.y += node.vy;
            // Subtle breathing wobble
            node.x += Math.sin(this.time + node.breathOffset) * 0.08;
            node.y += Math.cos(this.time * 0.7 + node.breathOffset) * 0.06;
            if (node.x < 80 || node.x > this.width - 80) node.vx *= -1;
            if (node.y < 60 || node.y > this.height - 60) node.vy *= -1;
        });

        // UI nodes
        this.uiNodes.forEach(ui => {
            ui.x += ui.vx;
            ui.y += ui.vy;
            if (ui.x < 10 || ui.x > this.width - ui.w - 10) ui.vx *= -1;
            if (ui.y < 10 || ui.y > this.height - ui.h - 10) ui.vy *= -1;
            ui.el.style.transform = `translate3d(${ui.x}px, ${ui.y}px, 0)`;
        });

        // Rain
        this.raindrops.forEach(drop => {
            drop.y += drop.speed;
            drop.x -= 0.3;
            if (drop.y > this.height) {
                drop.y = -drop.len;
                drop.x = Math.random() * this.width;
            }
        });
    }

    draw() {
        const ctx = this.ctx;
        ctx.clearRect(0, 0, this.width, this.height);

        // Layer 1: Rain
        this.drawRain(ctx);

        // Layer 2: Watercolor wash blobs (subtle atmosphere)
        this.drawWash(ctx);

        // Layer 3: Links - soft, bleeding lines
        this.drawLinks(ctx);

        // Layer 4: Nodes - watercolor text with soft glow
        this.drawNodes(ctx);
    }

    drawRain(ctx) {
        this.raindrops.forEach(drop => {
            ctx.beginPath();
            ctx.strokeStyle = `rgba(138, 154, 174, ${drop.alpha})`;
            ctx.lineWidth = 0.5;
            ctx.moveTo(drop.x, drop.y);
            ctx.lineTo(drop.x + 0.3, drop.y + drop.len);
            ctx.stroke();
        });
    }

    drawWash(ctx) {
        // Subtle watercolor wash that shifts slowly
        const t = this.time;

        // Teal wash
        const g1 = ctx.createRadialGradient(
            this.width * 0.3 + Math.sin(t * 0.3) * 40,
            this.height * 0.4 + Math.cos(t * 0.2) * 30,
            0,
            this.width * 0.3, this.height * 0.4, this.width * 0.35
        );
        g1.addColorStop(0, 'rgba(45, 106, 106, 0.025)');
        g1.addColorStop(1, 'rgba(45, 106, 106, 0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, this.width, this.height);

        // Purple wash
        const g2 = ctx.createRadialGradient(
            this.width * 0.7 + Math.cos(t * 0.25) * 50,
            this.height * 0.6 + Math.sin(t * 0.35) * 40,
            0,
            this.width * 0.7, this.height * 0.6, this.width * 0.3
        );
        g2.addColorStop(0, 'rgba(107, 91, 123, 0.02)');
        g2.addColorStop(1, 'rgba(107, 91, 123, 0)');
        ctx.fillStyle = g2;
        ctx.fillRect(0, 0, this.width, this.height);

        // Blue-gray wash
        const g3 = ctx.createRadialGradient(
            this.width * 0.5 + Math.sin(t * 0.4) * 60,
            this.height * 0.3 + Math.cos(t * 0.15) * 50,
            0,
            this.width * 0.5, this.height * 0.3, this.width * 0.4
        );
        g3.addColorStop(0, 'rgba(74, 85, 104, 0.02)');
        g3.addColorStop(1, 'rgba(74, 85, 104, 0)');
        ctx.fillStyle = g3;
        ctx.fillRect(0, 0, this.width, this.height);
    }

    drawLinks(ctx) {
        this.links.forEach(link => {
            const { source, target } = link;
            if (source.alpha < 0.1 || target.alpha < 0.1) return;

            const opacity = Math.min(source.alpha, target.alpha) * 0.25;

            // Soft bleeding line - draw multiple times with slight offset
            for (let i = 0; i < 3; i++) {
                const offsetX = (Math.random() - 0.5) * 1.5;
                const offsetY = (Math.random() - 0.5) * 1.5;
                ctx.beginPath();
                ctx.strokeStyle = `rgba(90, 106, 122, ${opacity * (0.5 + i * 0.2)})`;
                ctx.lineWidth = 1.5 - i * 0.3;
                ctx.moveTo(source.x + offsetX, source.y + offsetY);
                ctx.lineTo(target.x + offsetX, target.y + offsetY);
                ctx.stroke();
            }
        });
    }

    drawNodes(ctx) {
        this.nodes.forEach(node => {
            if (node.alpha < 0.05) return;
            ctx.globalAlpha = node.alpha;

            // 移动端使用更小的字体
            const fontSize = window.innerWidth <= 768 ? 11 : 13;
            const fontWeight = '300';
            ctx.font = `${fontWeight} ${fontSize}px "Helvetica Neue"`;
            const textWidth = ctx.measureText(node.title).width;
            const padX = window.innerWidth <= 768 ? 15 : 20;
            const padY = window.innerWidth <= 768 ? 10 : 12;
            const totalW = textWidth + padX * 2;
            const totalH = fontSize + padY * 2;
            const x = node.x - totalW / 2;
            const y = node.y - totalH / 2;

            node._w = totalW;
            node._h = totalH;

            // Watercolor glow behind text
            const glowRadius = Math.max(totalW, totalH) * 0.9;
            const glow = ctx.createRadialGradient(
                node.x, node.y, 0,
                node.x, node.y, glowRadius
            );

            // Parse node color for glow
            const glowColor = this.hexToRgba(node.color, node.hovered ? 0.2 : 0.1);
            const glowColorOuter = this.hexToRgba(node.color, 0);
            glow.addColorStop(0, glowColor);
            glow.addColorStop(0.5, this.hexToRgba(node.color, node.hovered ? 0.06 : 0.03));
            glow.addColorStop(1, glowColorOuter);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(node.x, node.y, glowRadius, 0, Math.PI * 2);
            ctx.fill();

            // Dark backdrop behind text for readability
            ctx.fillStyle = 'rgba(16, 18, 24, 0.75)';
            this.roundRect(ctx, x + 2, y + 2, totalW - 4, totalH - 4, 8);
            ctx.fill();

            // Hover: brighter background pill
            if (node.hovered) {
                ctx.fillStyle = 'rgba(44, 54, 68, 0.5)';
                this.roundRect(ctx, x, y, totalW, totalH, 10);
                ctx.fill();
            }


            // Text
            ctx.font = `${fontWeight} ${fontSize}px "Helvetica Neue"`;
            ctx.fillStyle = node.hovered ? '#FFFFFF' : '#E2E8F0';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(node.title, node.x, node.y);

            ctx.globalAlpha = 1;
        });
    }

    roundRect(ctx, x, y, w, h, r) {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);
        ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    hexToRgba(hex, alpha) {
        const h = hex.replace('#', '');
        const r = parseInt(h.substring(0, 2), 16);
        const g = parseInt(h.substring(2, 4), 16);
        const b = parseInt(h.substring(4, 6), 16);
        return `rgba(${r}, ${g}, ${b}, ${alpha})`;
    }

    animate() {
        this.update();
        this.draw();
        this._rafId = requestAnimationFrame(() => this.animate());
    }

    handleMouseMove(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;
        let hovering = false;
        this.canvas.style.cursor = 'default';

        this.nodes.forEach(node => {
            const hw = (node._w || 60) / 2;
            const hh = (node._h || 30) / 2;
            const inside = mouseX >= node.x - hw && mouseX <= node.x + hw &&
                           mouseY >= node.y - hh && mouseY <= node.y + hh;
            if (inside) {
                node.hovered = true;
                hovering = true;
                this.canvas.style.cursor = 'pointer';
            } else {
                node.hovered = false;
            }
        });
    }
    
    // 触摸事件处理
    handleTouchStart(e) {
        e.preventDefault();
        const rect = this.canvas.getBoundingClientRect();
        const touch = e.touches[0];
        const touchX = touch.clientX - rect.left;
        const touchY = touch.clientY - rect.top;
        
        // 检查是否点击了节点
        for (const node of this.nodes) {
            if (node.alpha < 0.1) continue;
            const hw = (node._w || 60) / 2;
            const hh = (node._h || 30) / 2;
            const inside = touchX >= node.x - hw && touchX <= node.x + hw &&
                          touchY >= node.y - hh && touchY <= node.y + hh;
            if (inside) {
                this.onNodeClick(node);
                break;
            }
        }
    }
    
    handleTouchMove(e) {
        e.preventDefault();
        // 移动端处理触摸移动逻辑
    }
    
    handleTouchEnd(e) {
        e.preventDefault();
        // 触摸结束处理
    }

    handleClick(e) {
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        for (const node of this.nodes) {
            if (node.alpha < 0.1) continue;
            const hw = (node._w || 60) / 2;
            const hh = (node._h || 30) / 2;
            const inside = mouseX >= node.x - hw && mouseX <= node.x + hw &&
                           mouseY >= node.y - hh && mouseY <= node.y + hh;
            if (inside) {
                this.onNodeClick(node);
                break;
            }
        }
    }

    filterNodes(query) {
        const lowerQ = query.toLowerCase();
        this.nodes.forEach(node => {
            const match = node.title.toLowerCase().includes(lowerQ) ||
                          (node.content && node.content.toLowerCase().includes(lowerQ));
            node.alpha = (query === '' || match) ? 1 : 0.05;
        });
    }
}

// ========================================
// App
// ========================================
class App {
    constructor() {
        this.parser = new SimpleMarkdownParser();
        this.searchInput = document.getElementById('search-input');
        this.articleReader = document.getElementById('article-reader');
        this.renderArea = document.getElementById('markdown-render-area');
        this.loadingText = document.getElementById('loading-text');
    }

    async init() {
        try {
            const response = await fetch('data.json');
            if (!response.ok) throw new Error('Load failed');
            const data = await response.json();

            this.loadingText.style.display = 'none';
            this.graph = new GraphEngine('graph-canvas', data, (node) => this.openArticle(node));

            this.searchInput.addEventListener('input', (e) => {
                this.graph.filterNodes(e.target.value);
            });

            this.articleReader.addEventListener('click', (e) => {
                if (e.target === this.articleReader) this.closeArticle();
            });

            document.addEventListener('keydown', (e) => {
                if (e.key === 'Escape') this.closeArticle();
            });

            this.showToast("click a node to wander");
        } catch (error) {
            console.error(error);
            this.loadingText.textContent = "failed to load";
            this.loadingText.style.color = PAL.textDim;
        }
    }

    openArticle(node) {
        const content = node.content || `# ${node.title}\n\n...`;
        const html = this.parser.parse(content);
        this.renderArea.innerHTML = html;
        this.articleReader.classList.add('active');
        this.searchInput.value = '';
        this.graph.filterNodes('');
    }

    closeArticle() {
        this.articleReader.classList.remove('active');
    }

    resetView() {
        this.closeArticle();
        this.searchInput.value = '';
        this.graph.filterNodes('');
    }

    showToast(msg) {
        const toast = document.getElementById('toast');
        toast.textContent = msg;
        toast.classList.add('show');
        setTimeout(() => { toast.classList.remove('show'); }, 3000);
    }
}

window.app = new App();
window.addEventListener('DOMContentLoaded', () => {
    window.app.init();
});