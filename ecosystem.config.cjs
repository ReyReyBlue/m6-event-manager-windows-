module.exports = {
    apps: [
        {
            name: "piletid",
            script: "dist/server.js",
            node_args: "--env-file=.env",
            kill_timeout: 10000,
        },
        {
            name: "piletid-worker",
            script: "dist/worker.js",
            node_args: "--env-file=.env",
            kill_timeout: 40000,
        },
    ],
};
