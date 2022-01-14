// 개발환경에서 api proxy 구축하는 로직
// 예) http://localhost:3000/api/users 요청시 http://localhost:5000/api/users 로 요청을 변경해줌

const { createProxyMiddleware } = require('http-proxy-middleware');

module.exports = app => {
    app.use(
        createProxyMiddleware(
            [
                '/audio/**',
                '/api/**',
                '/ar/**',
                '/etc/**',
                '/image/**',
                '/model/**',
                '/pdf/**',
                '/video/**',
            ],
            {
                target: 'http://localhost:5000',
            },
        ),
    );
    app.use(
        '/socket.io',
        createProxyMiddleware({
            target: 'ws://localhost:5500',
            changeOrigin: true,
            ws: true,
        }),
    );
};
