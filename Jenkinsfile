pipeline {
    agent any

    tools {
        nodejs 'NodeJS 22'
    }

    
    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }

        stage('API Tests') {
            steps {
                dir('services/api') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Worker Tests') {
            steps {
                dir('services/worker') {
                    sh 'npm ci'
                    sh 'npm test'
                }
            }
        }

        stage('Frontend Build and Tests') {
            steps {
                dir('services/frontend') {
                    sh 'npm ci'
		    sh 'npm test'
                    sh 'npm run build'		    
                }
            }
        }
    }
}
