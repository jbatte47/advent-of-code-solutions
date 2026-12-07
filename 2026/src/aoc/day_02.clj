(ns aoc.day-02
  (:require [clojure.string :as str]))

(def ^:private waypoint-pattern "roygbv")

(defn- advance [acc target]
  (if (<= target (:position acc))
    (assoc acc :position target :distance (+ (:distance acc) (- (+ 6 target) (:position acc))))
    (assoc acc :position target :distance (+ (:distance acc) (- target (:position acc))))))

(defn part-1 [raw-input]
  (->> (seq raw-input)
       (map (fn [input] (str/index-of waypoint-pattern input)))
       (reduce advance {:position 0 :distance 0})
       (:distance)))

(defn- priority [input]
  (let [position (str/index-of waypoint-pattern input)]
    (if (= 0 position) 6 position)))

(defn part-2 [raw-input]
  (->> (seq raw-input)
       (map priority)
       (sort >)
       (reduce advance {:position 0 :distance 0})
       (:distance)))
