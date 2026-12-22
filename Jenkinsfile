def runBuildScript(String name) {
    def dockerDir = params.DOCKER_BIN_DIR ?: env.VAL_AIM_DOCKER_BIN_DIR ?: ''
    withEnv(["VAL_AIM_DOCKER_BIN_DIR=${dockerDir}"]) {
        if (isUnix()) {
            sh "sh ci/${name}.sh"
        } else {
            bat '"%ProgramFiles%\\Git\\bin\\bash.exe" ci/' + name + '.sh'
        }
    }
}

def isMainBuild() {
    !env.CHANGE_ID && env.SOURCE_BRANCH in ['main', 'origin/main', 'refs/heads/main', 'refs/remotes/origin/main']
}

pipeline {
    agent any

    options {
        skipDefaultCheckout()
        disableConcurrentBuilds()
        timeout(time: 45, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '25'))
    }

    triggers {
        pollSCM('H/5 * * * *')
    }

    parameters {
        string(name: 'DOCKER_HUB_REPOSITORY', defaultValue: '', trim: true,
            description: 'Docker Hub destination. Defaults to the credential username/devopsoee.')
        string(name: 'DOCKER_BIN_DIR', defaultValue: '', trim: true,
            description: 'Docker CLI directory if Docker is outside the agent PATH')
    }

    stages {
        stage('Checkout') {
            steps {
                script {
                    def checkoutInfo = checkout scm
                    env.SOURCE_BRANCH = env.BRANCH_NAME ?: checkoutInfo.GIT_BRANCH ?: ''
                }
            }
        }

        stage('Quality gate') {
            steps {
                script { runBuildScript('quality-gate') }
            }
            post {
                always {
                    archiveArtifacts artifacts: '.ci/rust-tests.txt,.ci/clippy.json,.ci/lcov.info,.ci/ValAim.exe,.ci/SHA256SUMS.txt',
                        allowEmptyArchive: true
                }
            }
        }

        stage('SonarQube quality gate') {
            when { expression { isMainBuild() } }
            steps {
                withCredentials([string(credentialsId: 'sonarqube', variable: 'SONAR_TOKEN')]) {
                    script { runBuildScript('sonar-analysis') }
                }
            }
        }

        stage('Publish to Docker Hub') {
            when { expression { isMainBuild() } }
            steps {
                withCredentials([usernamePassword(credentialsId: 'dockerhub',
                    usernameVariable: 'DOCKER_HUB_USER', passwordVariable: 'DOCKER_HUB_TOKEN')]) {
                    script { runBuildScript('publish-image') }
                }
            }
        }
    }
}
